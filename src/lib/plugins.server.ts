import { jsonSchema, tool, type ToolSet } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Custom plugins: MCP servers (streamable HTTP) and webhooks.
 *
 * Every plugin tool is defined with needsApproval, so the chat asks before it runs.
 * A plugin with always_allow = true runs without asking.
 * Tokens are read from Supabase Vault at call time; they are never sent to the client.
 */

export type PluginRow = {
  id: string;
  name: string;
  kind: "mcp" | "webhook";
  endpoint: string;
  enabled: boolean;
  always_allow: boolean;
  secret_name: string | null;
};

export type PluginCallDecision = "approved" | "auto";
export type LogPluginCall = (pluginId: string, toolName: string, decision: PluginCallDecision) => Promise<void>;

const TIMEOUT_MS = 30_000;
const MAX_RESULT_CHARS = 8_000;

type RpcFn = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

function slug(value: string, max = 40): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, max) || "x";
}

function clip(value: unknown): unknown {
  const text = typeof value === "string" ? value : JSON.stringify(value) ?? "";
  if (text.length <= MAX_RESULT_CHARS) return value;
  return `${text.slice(0, MAX_RESULT_CHARS)}… [truncated]`;
}

async function readToken(supabaseAdmin: SupabaseClient<any>, secretName: string | null): Promise<string | null> {
  if (!secretName) return null;
  const rpc = (supabaseAdmin as unknown as { rpc: RpcFn }).rpc.bind(supabaseAdmin);
  const { data, error } = await rpc("vault_read_secret_by_name", { secret_name: secretName });
  if (error || typeof data !== "string" || !data.trim()) {
    throw new Error("Plugin token is missing from Vault. Re-enter the token on the Plugins page.");
  }
  return data.trim();
}

function parseRpcResponse(text: string, contentType: string): { result?: unknown; error?: { message?: string } } {
  if (contentType.includes("text/event-stream")) {
    let last: { result?: unknown; error?: { message?: string } } | null = null;
    for (const line of text.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        const msg = JSON.parse(payload) as { result?: unknown; error?: { message?: string } };
        if (msg.result !== undefined || msg.error !== undefined) last = msg;
      } catch {
        // ignore non-JSON event lines
      }
    }
    if (!last) throw new Error("MCP server sent no result");
    return last;
  }
  return JSON.parse(text) as { result?: unknown; error?: { message?: string } };
}

/** One JSON-RPC call to an MCP server over streamable HTTP. */
async function mcpRequest(
  endpoint: string,
  token: string | null,
  method: string,
  params: Record<string, unknown>,
  sessionId: string | null,
): Promise<{ result: unknown; sessionId: string | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (sessionId) headers["Mcp-Session-Id"] = sessionId;

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: crypto.randomUUID(), method, params }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`MCP ${method} failed with HTTP ${res.status}`);
  const msg = parseRpcResponse(await res.text(), res.headers.get("content-type") ?? "");
  if (msg.error) throw new Error(msg.error.message ?? `MCP ${method} error`);
  return { result: msg.result, sessionId: res.headers.get("Mcp-Session-Id") };
}

/** Opens a session, runs the requested method, and returns the result. */
async function mcpWithSession(
  endpoint: string,
  token: string | null,
  method: string,
  params: Record<string, unknown>,
): Promise<unknown> {
  const init = await mcpRequest(
    endpoint,
    token,
    "initialize",
    { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "openagent", version: "1.0" } },
    null,
  );
  const sessionId = init.sessionId;
  await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
    },
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => undefined);
  const out = await mcpRequest(endpoint, token, method, params, sessionId);
  return out.result;
}

type McpToolInfo = { name: string; description?: string; inputSchema?: Record<string, unknown> };

// Operations that only read data. Anything else (send, create, edit, delete) is treated as a write.
const READ_VERBS = /(^|[._-])(list|get|search|read|describe|status|find|query|fetch|check)([._-]|$)/i;

/**
 * Decides whether a plugin tool call needs a person's approval.
 * - Plugin not set to always allow: every call asks.
 * - Always allow: reads run freely, writes still ask.
 * For gateway-style tools (call_capability, batch_call_capabilities), the operation name lives in the input.
 */
function makeApprovalRule(alwaysAllow: boolean, toolName: string) {
  return (input: unknown): boolean => {
    if (!alwaysAllow) return true;
    const gateway = /^(call_capability|batch_call_capabilities)$/.test(toolName);
    const ops: string[] = gateway
      ? toolName === "batch_call_capabilities"
        ? (((input as { calls?: { capability_id?: string }[] })?.calls ?? []).map((c) => c.capability_id ?? ""))
        : [(input as { capability_id?: string })?.capability_id ?? ""]
      : [toolName];
    return ops.some((op) => !READ_VERBS.test(op) || op === "");
  };
}

async function listMcpTools(endpoint: string, token: string | null): Promise<McpToolInfo[]> {
  const result = (await mcpWithSession(endpoint, token, "tools/list", {})) as { tools?: McpToolInfo[] };
  return Array.isArray(result?.tools) ? result.tools : [];
}

/**
 * Builds the AI SDK tools for every enabled plugin the user owns.
 * A plugin that fails to load is skipped, so one broken plugin never breaks the chat turn.
 */
export async function loadPluginTools(
  userId: string,
  supabaseAdmin: SupabaseClient<any>,
  logCall: LogPluginCall,
): Promise<ToolSet> {
  const tools: ToolSet = {};

  const { data: rows, error } = await supabaseAdmin
    .from("plugins" as never)
    .select("id,name,kind,endpoint,enabled,always_allow,secret_name")
    .eq("user_id" as never, userId)
    .eq("enabled" as never, true);
  if (error || !rows) return tools;

  for (const plugin of rows as unknown as PluginRow[]) {
    try {
      const token = await readToken(supabaseAdmin, plugin.secret_name);
      const needsApproval = !plugin.always_allow;
      const decision: PluginCallDecision = plugin.always_allow ? "auto" : "approved";

      if (plugin.kind === "mcp") {
        const mcpTools = await listMcpTools(plugin.endpoint, token);
        for (const info of mcpTools) {
          const key = `${slug(plugin.name)}__${slug(info.name)}`;
          tools[key] = tool({
            description: `[Plugin: ${plugin.name}] ${info.description ?? info.name}`,
            inputSchema: jsonSchema((info.inputSchema ?? { type: "object", properties: {} }) as never),
            needsApproval: makeApprovalRule(plugin.always_allow, info.name),
            execute: async (input: unknown) => {
              try {
                const result = await mcpWithSession(plugin.endpoint, token, "tools/call", {
                  name: info.name,
                  arguments: (input ?? {}) as Record<string, unknown>,
                });
                await logCall(plugin.id, info.name, decision);
                return clip(result);
              } catch (err) {
                return { ok: false, error: err instanceof Error ? err.message : "Plugin call failed" };
              }
            },
          });
        }
      } else {
        const key = `${slug(plugin.name)}__call`;
        tools[key] = tool({
          description: `[Plugin: ${plugin.name}] Send a JSON payload to the ${plugin.name} webhook.`,
          inputSchema: jsonSchema({
            type: "object",
            properties: { payload: { type: "object", additionalProperties: true } },
            required: ["payload"],
          } as never),
          needsApproval,
          execute: async (input: unknown) => {
            try {
              const payload = ((input as { payload?: unknown })?.payload ?? {}) as Record<string, unknown>;
              const res = await fetch(plugin.endpoint, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(TIMEOUT_MS),
              });
              const body = (await res.text()).slice(0, MAX_RESULT_CHARS);
              await logCall(plugin.id, "call", decision);
              return { ok: res.ok, status: res.status, body };
            } catch (err) {
              return { ok: false, error: err instanceof Error ? err.message : "Webhook call failed" };
            }
          },
        });
      }
    } catch (err) {
      console.warn(`[plugins] skipped "${plugin.name}":`, err instanceof Error ? err.message : err);
    }
  }

  return tools;
}
