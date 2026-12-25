CREATE TABLE public.plugins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('mcp', 'webhook')),
  endpoint text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  always_allow boolean NOT NULL DEFAULT false,
  secret_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.plugins TO authenticated;
GRANT ALL ON public.plugins TO service_role;

ALTER TABLE public.plugins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own plugins"
  ON public.plugins FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can create their own plugins"
  ON public.plugins FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can update their own plugins"
  ON public.plugins FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete their own plugins"
  ON public.plugins FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

CREATE INDEX plugins_user_id_idx ON public.plugins (user_id);

CREATE TRIGGER plugins_set_updated_at
  BEFORE UPDATE ON public.plugins
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.plugin_call_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plugin_id uuid REFERENCES public.plugins(id) ON DELETE SET NULL,
  tool_name text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'denied', 'auto')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.plugin_call_log TO authenticated;
GRANT ALL ON public.plugin_call_log TO service_role;

ALTER TABLE public.plugin_call_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own plugin call log"
  ON public.plugin_call_log FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can create their own plugin call log"
  ON public.plugin_call_log FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE INDEX plugin_call_log_user_id_created_at_idx
  ON public.plugin_call_log (user_id, created_at DESC);

CREATE INDEX plugin_call_log_plugin_id_idx
  ON public.plugin_call_log (plugin_id);