create table public.allocation_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  personal_bp int not null default 5000 check (personal_bp >= 0),
  business_bp int not null default 2500 check (business_bp >= 0),
  savings_bp int not null default 1500 check (savings_bp >= 0),
  charity_bp int not null default 1000 check (charity_bp >= 0),
  check (personal_bp + business_bp + savings_bp + charity_bp = 10000),
  unique (user_id, name), unique (user_id, id)
);
create table public.allocations (
  transaction_id uuid primary key,
  user_id uuid not null,
  profile_id uuid not null,
  income_minor bigint not null check (income_minor > 0),
  proposed bigint[] not null,
  confirmed bigint[] not null,
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade,
  foreign key (user_id, profile_id) references public.allocation_profiles (user_id, id)
);
alter table public.transactions drop constraint transactions_type_check,
  add constraint transactions_type_check check (type in ('opening','income'));
alter table public.ledger_entries drop constraint ledger_entries_kind_check,
  add constraint ledger_entries_kind_check check (kind in ('cash','opening','income'));
alter table public.allocation_profiles enable row level security;
alter table public.allocations enable row level security;
revoke all on public.allocation_profiles, public.allocations from anon, authenticated;
grant select on public.allocation_profiles, public.allocations to authenticated;
grant update (personal_bp, business_bp, savings_bp, charity_bp) on public.allocation_profiles to authenticated;
create policy own_profiles_read on public.allocation_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy own_profiles_edit on public.allocation_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_allocations on public.allocations for select to authenticated using (user_id = (select auth.uid()));
create trigger audit_alloc_profiles after update on public.allocation_profiles
  for each row execute function public.audit_row();

create function public.add_default_profiles() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.allocation_profiles (user_id, name)
  select new.id, unnest(array['Salário','Outro rendimento pessoal','Rendimento ocasional','Personalizado']);
  return new;
end $$;
create trigger on_profile_created after insert on public.profiles
  for each row execute function public.add_default_profiles();
insert into public.allocation_profiles (user_id, name)
  select id, unnest(array['Salário','Outro rendimento pessoal','Rendimento ocasional','Personalizado']) from public.profiles;

-- Ordem dos valores: pessoal, negócio, poupança, caridade. O resto vai para a poupança.
create function public.propose_allocation(p_profile uuid, p_amount bigint) returns text[]
language plpgsql stable security invoker set search_path = '' as $$
declare p public.allocation_profiles; bp int[]; r bigint[]; i int; rest bigint;
begin
  select * into p from public.allocation_profiles where id = p_profile;
  if p.id is null or p_amount <= 0 then raise exception 'dados inválidos'; end if;
  bp := array[p.personal_bp, p.business_bp, p.savings_bp, p.charity_bp];
  for i in 1..4 loop r[i] := p_amount * bp[i] / 10000; end loop;
  rest := p_amount - (r[1]+r[2]+r[3]+r[4]);
  i := case when bp[3] > 0 then 3 when bp[1] > 0 then 1 when bp[2] > 0 then 2 else 4 end;
  r[i] := r[i] + rest;
  return r::text[];
end $$;

create function public.record_income(p_account uuid, p_profile uuid, p_amount bigint, p_parts bigint[],
  p_date date, p_description text, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tx uuid;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  if not exists (select 1 from public.financial_accounts where id = p_account and user_id = uid and is_active)
     or not exists (select 1 from public.allocation_profiles where id = p_profile and user_id = uid)
     then raise exception 'conta ou perfil inválido'; end if;
  if p_amount is null or p_amount <= 0 or cardinality(p_parts) <> 4 or array_position(p_parts, null) is not null
     or 0 > any(p_parts) or (select sum(x) from unnest(p_parts) x) <> p_amount then raise exception 'soma errada'; end if;
  if p_date is null or p_date > (now() at time zone 'Africa/Maputo')::date then raise exception 'data inválida'; end if;
  insert into public.transactions (user_id, type, occurred_on, description, idempotency_key)
    values (uid, 'income', p_date, p_description, p_key) returning id into tx;
  insert into public.allocations values (tx, uid, p_profile, p_amount,
    public.propose_allocation(p_profile, p_amount)::bigint[], p_parts);
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, amount_minor)
  select uid, tx, s.kind, case when s.kind = 'cash' then p_account end, f.id, v.amount * s.sign
  from unnest(array['personal','business','savings','charity'], p_parts) v(code, amount)
  join public.funds f on f.user_id = uid and f.code = v.code
  cross join (values ('cash', 1), ('income', -1)) s(kind, sign)
  where v.amount > 0;
end $$;
revoke execute on function public.add_default_profiles(), public.propose_allocation(uuid,bigint),
  public.record_income(uuid,uuid,bigint,bigint[],date,text,uuid) from public, anon, authenticated;
grant execute on function public.propose_allocation(uuid,bigint),
  public.record_income(uuid,uuid,bigint,bigint[],date,text,uuid) to authenticated;
