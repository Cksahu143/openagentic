import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Blocks, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/plugins")({
  head: () => ({ meta: [{ title: "Plugins · OpenAgent" }] }),
  component: PluginsPage,
});

// The plugins tables are not in the generated types yet, so the client is used untyped here.
const db = supabase as unknown as { from: (table: string) => any };

type Plugin = {
  id: string;
  name: string;
  kind: "mcp" | "webhook";
  endpoint: string;
  enabled: boolean;
  always_allow: boolean;
};

type CallLog = {
  id: string;
  tool_name: string;
  decision: string;
  created_at: string;
};

function PluginsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [kind, setKind] = useState<"mcp" | "webhook">("mcp");

  const plugins = useQuery({
    queryKey: ["plugins"],
    queryFn: async () => {
      const { data, error } = await db
        .from("plugins")
        .select("id,name,kind,endpoint,enabled,always_allow")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Plugin[];
    },
  });

  const calls = useQuery({
    queryKey: ["plugin_call_log"],
    queryFn: async () => {
      const { data, error } = await db
        .from("plugin_call_log")
        .select("id,tool_name,decision,created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as CallLog[];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Not signed in");
      if (!name.trim()) throw new Error("Give the plugin a name");
      try {
        new URL(endpoint.trim());
      } catch {
        throw new Error("Endpoint must be a full URL, for example https://example.com/mcp");
      }
      const { error } = await db.from("plugins").insert({
        user_id: auth.user.id,
        name: name.trim(),
        kind,
        endpoint: endpoint.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      setEndpoint("");
      qc.invalidateQueries({ queryKey: ["plugins"] });
      toast.success("Plugin added");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not add the plugin"),
  });

  const update = useMutation({
    mutationFn: async (args: { id: string; patch: Partial<Plugin> }) => {
      const { error } = await db.from("plugins").update(args.patch).eq("id", args.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["plugins"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("plugins").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["plugins"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Delete failed"),
  });

  return (
    <AppShell title="Plugins" subtitle="Connect MCP servers and webhooks. Every tool asks before it runs unless you allow it.">
      <div className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
        <section className="rounded-xl border border-border/60 bg-surface/60 p-5">
          <div className="flex items-start gap-3">
            <Blocks className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Add a plugin</h2>
              <p className="text-xs text-muted-foreground">
                MCP servers expose their own tools. A webhook receives the payload the agent sends it.
              </p>
            </div>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_2fr_auto]">
            <Input placeholder="Name, e.g. Notes" value={name} onChange={(e) => setName(e.target.value)} />
            <select
              className="h-9 rounded-md border border-border bg-background px-2 text-sm"
              value={kind}
              onChange={(e) => setKind(e.target.value as "mcp" | "webhook")}
            >
              <option value="mcp">MCP server</option>
              <option value="webhook">Webhook</option>
            </select>
            <Input
              placeholder="https://…"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
            />
            <Button onClick={() => add.mutate()} disabled={add.isPending}>
              Add
            </Button>
          </div>
        </section>

        <section className="rounded-xl border border-border/60 bg-surface/60">
          <div className="border-b border-border/60 px-4 py-3 text-sm font-semibold">Your plugins</div>
          {(plugins.data?.length ?? 0) === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No plugins yet.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {plugins.data!.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {p.name}
                      <span className="rounded border border-border/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {p.kind}
                      </span>
                      {!p.enabled && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                          disabled
                        </span>
                      )}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{p.endpoint}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={p.always_allow}
                        onChange={(e) => update.mutate({ id: p.id, patch: { always_allow: e.target.checked } })}
                      />
                      Always allow
                    </label>
                    <Button
                      size="sm"
                      variant="ghost"
                      title={p.enabled ? "Disable" : "Enable"}
                      onClick={() => update.mutate({ id: p.id, patch: { enabled: !p.enabled } })}
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => remove.mutate(p.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border/60 bg-surface/60">
          <div className="border-b border-border/60 px-4 py-3 text-sm font-semibold">Recent tool calls</div>
          {(calls.data?.length ?? 0) === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No tool calls yet.</p>
          ) : (
            <ul className="divide-y divide-border/60 text-xs">
              {calls.data!.map((c) => (
                <li key={c.id} className="flex justify-between gap-3 px-4 py-2">
                  <span className="font-mono">{c.tool_name}</span>
                  <span className="text-muted-foreground">
                    {c.decision} · {new Date(c.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
