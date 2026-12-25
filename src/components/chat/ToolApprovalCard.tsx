import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// The plugins table is not in the generated types yet, so the client is used untyped here.
const db = supabase as unknown as { from: (table: string) => any };

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "x";
}

type Props = {
  approvalId: string;
  toolName: string;
  input: unknown;
  onRespond: (approvalId: string, approved: boolean) => void;
};

/**
 * Shown in the chat when a plugin tool needs permission.
 * Tool names look like <pluginname>__<toolname>; the part before "__" identifies the plugin.
 */
export function ToolApprovalCard({ approvalId, toolName, input, onRespond }: Props) {
  const [alwaysAllow, setAlwaysAllow] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const pluginPrefix = toolName.split("__")[0];

  async function respond(approved: boolean) {
    setBusy(true);
    try {
      if (approved && alwaysAllow) {
        const { data: rows, error } = await db.from("plugins").select("id,name");
        if (error) throw error;
        const match = (rows ?? []).find((r: { name: string }) => slug(r.name) === pluginPrefix);
        if (match) {
          const { error: updateError } = await db.from("plugins").update({ always_allow: true }).eq("id", match.id);
          if (updateError) throw updateError;
          qc.invalidateQueries({ queryKey: ["plugins"] });
        }
      }
      onRespond(approvalId, approved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your choice");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="my-2 rounded-lg border border-border bg-surface/60 p-3 text-sm">
      <div className="font-medium">Allow this tool to run?</div>
      <div className="mt-1 font-mono text-xs text-muted-foreground">{toolName}</div>
      <pre className="mt-2 max-h-48 overflow-auto rounded bg-background/60 p-2 text-xs">
        {JSON.stringify(input ?? {}, null, 2)}
      </pre>
      <label className="mt-2 flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={alwaysAllow}
          onChange={(e) => setAlwaysAllow(e.target.checked)}
        />
        Always allow every tool in this plugin
      </label>
      <div className="mt-3 flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => respond(true)}>
          Approve
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => respond(false)}>
          Deny
        </Button>
      </div>
    </div>
  );
}
