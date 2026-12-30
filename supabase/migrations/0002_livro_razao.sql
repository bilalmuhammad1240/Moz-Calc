create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('opening')),
  occurred_on date not null default (now() at time zone 'Africa/Maputo')::date,
  description text,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key), unique (user_id, id)
);
create table public.ledger_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  transaction_id uuid not null,
  kind text not null check (kind in ('cash','opening')),
  account_id uuid,
  fund_id uuid not null,
  amount_minor bigint not null check (amount_minor <> 0),
  check ((kind = 'cash') = (account_id is not null)),
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade,
  foreign key (user_id, account_id) references public.financial_accounts (user_id, id),
  foreign key (user_id, fund_id) references public.funds (user_id, id)
);
create index on public.ledger_entries (user_id, account_id, fund_id);
create index on public.ledger_entries (transaction_id);

create function public.check_balanced() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries where transaction_id = new.transaction_id
             group by fund_id having sum(amount_minor) <> 0) then
    raise exception 'lançamentos desequilibrados';
  end if;
  return null;
end $$;
create constraint trigger balanced after insert or update on public.ledger_entries
  deferrable initially deferred for each row execute function public.check_balanced();

alter table public.transactions enable row level security;
alter table public.ledger_entries enable row level security;
revoke all on public.transactions, public.ledger_entries from anon, authenticated;
grant select on public.transactions, public.ledger_entries to authenticated;
create policy own_tx on public.transactions for select to authenticated using (user_id = (select auth.uid()));
create policy own_entries on public.ledger_entries for select to authenticated using (user_id = (select auth.uid()));
revoke insert on public.financial_accounts from authenticated;

create view public.account_balances with (security_invoker = true) as
  select a.id, a.name, a.type, a.is_active, coalesce(sum(e.amount_minor), 0)::text as balance_minor
  from public.financial_accounts a left join public.ledger_entries e on e.account_id = a.id
  group by a.id;
create view public.fund_balances with (security_invoker = true) as
  select f.id, f.code, f.name, coalesce(sum(e.amount_minor), 0)::text as balance_minor
  from public.funds f left join public.ledger_entries e on e.fund_id = f.id and e.kind = 'cash'
  group by f.id;
revoke all on public.account_balances, public.fund_balances from anon, authenticated;
grant select on public.account_balances, public.fund_balances to authenticated;

create function public.create_account(p_name text, p_type text, p_personal bigint, p_business bigint,
  p_savings bigint, p_charity bigint, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); acc uuid; tx uuid;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  if least(p_personal, p_business, p_savings, p_charity) < 0 then raise exception 'valor negativo'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  insert into public.financial_accounts (user_id, name, type) values (uid, trim(p_name), p_type) returning id into acc;
  insert into public.transactions (user_id, type, description, idempotency_key)
    values (uid, 'opening', 'Saldo inicial', p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, amount_minor)
  select uid, tx, s.kind, case when s.kind = 'cash' then acc end, f.id, v.amount * s.sign
  from (values ('personal', p_personal), ('business', p_business), ('savings', p_savings), ('charity', p_charity)) v(code, amount)
  join public.funds f on f.user_id = uid and f.code = v.code
  cross join (values ('cash', 1), ('opening', -1)) s(kind, sign)
  where v.amount > 0;
end $$;
revoke execute on function public.create_account(text,text,bigint,bigint,bigint,bigint,uuid) from public, anon;
grant execute on function public.create_account(text,text,bigint,bigint,bigint,bigint,uuid) to authenticated;

create function public.guard_deactivate() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.is_active and not new.is_active and
     coalesce((select sum(amount_minor) from public.ledger_entries where account_id = new.id), 0) <> 0 then
    raise exception 'conta com saldo';
  end if;
  return new;
end $$;
create trigger no_deactivate_with_money before update on public.financial_accounts
  for each row execute function public.guard_deactivate();
revoke execute on function public.check_balanced(), public.guard_deactivate() from public, anon, authenticated;
