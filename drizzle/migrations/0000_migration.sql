create type public.app_role as enum ('admin', 'support');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "Users read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

-- First user becomes admin, others support
create or replace function public.handle_new_user_role()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'support');
  end if;
  return new;
end; $$;
create trigger on_auth_user_created_role after insert on auth.users for each row execute function public.handle_new_user_role();

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.companies to authenticated;
grant all on public.companies to service_role;
alter table public.companies enable row level security;
create policy "Auth read companies" on public.companies for select to authenticated using (true);
create policy "Admin insert companies" on public.companies for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admin update companies" on public.companies for update to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admin delete companies" on public.companies for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.queries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  sql_code text not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.queries to authenticated;
grant all on public.queries to service_role;
alter table public.queries enable row level security;
create policy "Auth read queries" on public.queries for select to authenticated using (true);
create policy "Admin insert queries" on public.queries for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admin update queries" on public.queries for update to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admin delete queries" on public.queries for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.company_queries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  query_id uuid not null references public.queries(id) on delete cascade,
  unique (company_id, query_id)
);
grant select, insert, update, delete on public.company_queries to authenticated;
grant all on public.company_queries to service_role;
alter table public.company_queries enable row level security;
create policy "Auth read cq" on public.company_queries for select to authenticated using (true);
create policy "Admin insert cq" on public.company_queries for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admin delete cq" on public.company_queries for delete to authenticated using (public.has_role(auth.uid(), 'admin'));