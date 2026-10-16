CREATE TABLE public.user_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text NOT NULL CHECK (action IN ('create','update','delete')),
  target_id uuid,
  target_email text,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_audit_log TO authenticated;
GRANT ALL ON public.user_audit_log TO service_role;
ALTER TABLE public.user_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin read audit" ON public.user_audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));