create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'MZN' check (currency = 'MZN'),
  timezone text not null default 'Africa/Maputo',
  created_at timestamptz not null default now()
);
create table public.funds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null check (code in ('personal','business','savings','charity')),
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, code),
  unique (user_id, id)
);
create table public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  type text not null check (type in ('cash','mpesa','emola','bank','other')),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (user_id, id)
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  table_name text not null,
  record_id uuid not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.funds enable row level security;
alter table public.financial_accounts enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.profiles, public.funds, public.financial_accounts, public.audit_logs from anon, authenticated;
grant select on public.profiles, public.funds, public.financial_accounts, public.audit_logs to authenticated;
grant insert (name, type, description) on public.financial_accounts to authenticated;
grant update (name, description, is_active) on public.financial_accounts to authenticated;

create policy own_profile on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_funds on public.funds for select to authenticated using (user_id = (select auth.uid()));
create policy own_accounts_read on public.financial_accounts for select to authenticated using (user_id = (select auth.uid()));
create policy own_accounts_add on public.financial_accounts for insert to authenticated with check (user_id = (select auth.uid()));
create policy own_accounts_edit on public.financial_accounts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_audit on public.audit_logs for select to authenticated using (user_id = (select auth.uid()));

create function public.audit_row() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (user_id, table_name, record_id, action, old_data, new_data)
  values (new.user_id, tg_table_name, new.id, tg_op,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return new;
end $$;
create trigger audit_accounts after insert or update on public.financial_accounts
  for each row execute function public.audit_row();

create function public.setup_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.funds (user_id, code, name) values
    (new.id,'personal','Despesas pessoais'), (new.id,'business','Investimento em negócios'),
    (new.id,'savings','Poupança'), (new.id,'charity','Caridade');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.setup_new_user();
revoke execute on function public.audit_row(), public.setup_new_user() from public, anon, authenticated;
