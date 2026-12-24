import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirePermission } from "@/lib/permissions.server";
import { ensureVM, getVM, vmExecuteCommand } from "@/lib/vm.server";
import { executePythonTool, isPythonServiceHealthy } from "@/lib/python-bridge.server";

export const startVirtualComputer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePermission(context.supabase, context.userId, "computer:use");
    return ensureVM(context.supabase, context.userId, null);
  });

export const runVirtualComputerCommand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ vmId: z.string().uuid(), command: z.string().min(1).max(2000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requirePermission(context.supabase, context.userId, "computer:use");
    const vm = await getVM(context.supabase, data.vmId);
    if (!vm) throw new Error("Virtual computer not found.");
    return vmExecuteCommand(context.supabase, vm.id, vm, data.command);
  });

/** Browse a page inside the virtual computer's web browser app. */
export const browseInVirtualComputer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ vmId: z.string().uuid(), url: z.string().min(1).max(2000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requirePermission(context.supabase, context.userId, "computer:use");
    await requirePermission(context.supabase, context.userId, "browser:use");
    const vm = await getVM(context.supabase, data.vmId);
    if (!vm) throw new Error("Virtual computer not found.");
    const url = /^https?:\/\//i.test(data.url) ? data.url : `https://${data.url}`;
    if (!(await isPythonServiceHealthy())) {
      return { ok: false as const, error: "The remote browser on the EC2 instance is not reachable." };
    }
    const nav = await executePythonTool(
      "agent_browser_navigate",
      { user_id: context.userId, url, max_chars: 20000 },
      ["agent_browser"],
    );
    if (!nav.ok) return { ok: false as const, error: nav.error ?? "Remote browser failed to load the page." };
    const out = (nav.output ?? {}) as { url?: string; title?: string; text?: string };
    return {
      ok: true as const,
      url: out.url ?? url,
      title: out.title ?? "",
      text: (out.text ?? "").slice(0, 20000),
    };
  });

/** Deletes this user's finished sub-agents and closes their browsers. */
export const clearFinishedSubAgents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Runs that never reported back (the server process was recycled) stay "running" forever.
    // Mark anything older than 20 minutes as stopped so it can be cleared.
    await context.supabase
      .from("sub_agents")
      .update({ status: "failed", result: "Stopped: no response after 20 minutes" })
      .eq("user_id", context.userId)
      .eq("status", "running")
      .lt("created_at", new Date(Date.now() - 20 * 60_000).toISOString());

    const { data: finished, error } = await context.supabase
      .from("sub_agents")
      .select("id, vm_id")
      .eq("user_id", context.userId)
      .in("status", ["completed", "failed", "error"]);
    if (error) throw new Error(error.message);
    const rows = finished ?? [];
    if (rows.length === 0) return { ok: true as const, deleted: 0 };

    const { error: delError } = await context.supabase
      .from("sub_agents")
      .delete()
      .in("id", rows.map((r) => r.id));
    if (delError) throw new Error(delError.message);

    if (await isPythonServiceHealthy()) {
      await Promise.all(
        rows
          .filter((r) => r.vm_id)
          .map((r) =>
            executePythonTool(
              "agent_browser_close_session",
              { user_id: `${context.userId}:${r.vm_id}` },
              ["agent_browser"],
            ).catch(() => null),
          ),
      );
    }
    return { ok: true as const, deleted: rows.length };
  });

/** Latest live JPEG frame of the agent's own browser on the EC2 instance. */
export const getBrowserFrame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ vmId: z.string().uuid(), subVmId: z.string().uuid().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requirePermission(context.supabase, context.userId, "computer:use");
    await requirePermission(context.supabase, context.userId, "browser:use");
    const vm = await getVM(context.supabase, data.vmId);
    if (!vm) throw new Error("Virtual computer not found.");
    if (!(await isPythonServiceHealthy())) {
      return { ok: false as const, error: "The remote browser on the EC2 instance is not reachable." };
    }
    // A sub-agent's browser is keyed by its own VM id; the main agent uses the bare user id
    const key = data.subVmId ? `${context.userId}:${data.subVmId}` : context.userId;
    const frame = await executePythonTool("agent_browser_frame", { user_id: key }, ["agent_browser"]);
    if (!frame.ok) return { ok: false as const, error: frame.error ?? "No browser frame available yet." };
    const out = (frame.output ?? {}) as { jpeg_base64?: string; url?: string; title?: string };
    return {
      ok: true as const,
      jpegBase64: out.jpeg_base64 ?? "",
      url: out.url ?? "",
      title: out.title ?? "",
    };
  });

/** Install / launch an app inside the virtual computer. */
export const openVirtualComputerApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ vmId: z.string().uuid(), app: z.string().min(1).max(60) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requirePermission(context.supabase, context.userId, "computer:use");
    const vm = await getVM(context.supabase, data.vmId);
    if (!vm) throw new Error("Virtual computer not found.");
    return vmExecuteCommand(context.supabase, vm.id, vm, `open ${data.app}`);
  });
