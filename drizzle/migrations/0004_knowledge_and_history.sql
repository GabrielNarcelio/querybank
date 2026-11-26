CREATE TABLE public.knowledge_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.knowledge_docs TO authenticated;
GRANT ALL ON public.knowledge_docs TO service_role;
ALTER TABLE public.knowledge_docs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "kd read" ON public.knowledge_docs FOR SELECT TO authenticated USING (true);
CREATE POLICY "kd insert" ON public.knowledge_docs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "kd update" ON public.knowledge_docs FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.query_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  prompt text NOT NULL,
  generated_sql text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.query_history TO authenticated;
GRANT ALL ON public.query_history TO service_role;
ALTER TABLE public.query_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "qh read own" ON public.query_history FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "qh insert own" ON public.query_history FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());