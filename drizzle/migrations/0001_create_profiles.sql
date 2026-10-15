CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  role text NOT NULL DEFAULT 'support' CHECK (role IN ('admin','support'))
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or admin profiles" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.sync_profile_role() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare uid uuid := coalesce(new.user_id, old.user_id);
begin
  insert into public.profiles (id, email, role)
  select u.id, u.email,
    case when exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin') then 'admin' else 'support' end
  from auth.users u where u.id = uid
  on conflict (id) do update set email = excluded.email, role = excluded.role;
  return null;
end; $$;

CREATE TRIGGER user_roles_sync_profile AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_role();

INSERT INTO public.profiles (id, email, role)
SELECT u.id, u.email,
  case when exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin') then 'admin' else 'support' end
FROM auth.users u
ON CONFLICT (id) DO NOTHING;