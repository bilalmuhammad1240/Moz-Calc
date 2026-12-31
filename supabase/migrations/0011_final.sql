create table public.business_assets (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, business_id uuid not null, name text not null,
  cost_minor bigint not null check (cost_minor > 0), residual_minor bigint not null check (residual_minor >= 0 and residual_minor < cost_minor),
  months int not null check (months between 1 and 600), acquired_on date not null, purchase_tx uuid not null unique, unique (user_id, id),
  foreign key (user_id, business_id) references public.businesses (user_id, id));
alter table public.business_assets enable row level security;
revoke all on public.business_assets from anon, authenticated;
grant select on public.business_assets to authenticated;
create policy own on public.business_assets for select to authenticated using (user_id = (select auth.uid()));
alter table public.transactions add column asset_id uuid, drop constraint transactions_type_check,
  add constraint transactions_type_check check (type in ('opening','income','expense','account_transfer','fund_transfer','swap','adjustment','reversal','capital','purchase','sale','biz_expense','biz_transfer','distribution','capital_return','refund','asset','depreciation'));
alter table public.ledger_entries drop constraint ledger_entries_kind_check,
  add constraint ledger_entries_kind_check check (kind in ('cash','opening','income','expense','reclass','adjustment','investment','capital','stock','revenue','cogs','distribution','asset'));
alter table public.businesses add column reserve_minor bigint not null default 0 check (reserve_minor >= 0);
grant update (reserve_minor) on public.businesses to authenticated;

create function public.asset_op(p_business uuid, p_account uuid, p_name text, p_cost bigint, p_residual bigint, p_months int, p_date date, p_key uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tx uuid;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  if p_date > (now() at time zone 'Africa/Maputo')::date or coalesce(trim(p_name), '') = '' then raise exception 'dados inválidos'; end if;
  insert into public.transactions (user_id, type, occurred_on, description, amount_minor, idempotency_key)
    values (uid, 'asset', p_date, p_name, p_cost, p_key) returning id into tx;
  insert into public.business_assets (user_id, business_id, name, cost_minor, residual_minor, months, acquired_on, purchase_tx)
    values (uid, p_business, p_name, p_cost, p_residual, p_months, p_date, tx);
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, business_id, amount_minor)
    values (uid, tx, 'cash', p_account, p_business, -p_cost), (uid, tx, 'asset', null, p_business, p_cost);
  perform public.assert_no_negative(uid);
end $$;

create function public.depreciate(p_asset uuid, p_key uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); a public.business_assets; tx uuid; n int; due bigint; posted bigint; today date := (now() at time zone 'Africa/Maputo')::date;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  select * into a from public.business_assets where id = p_asset and user_id = uid;
  if a.id is null or exists (select 1 from public.transactions where reverses_id = a.purchase_tx) then raise exception 'dados inválidos'; end if;
  n := extract(year from age(today, a.acquired_on)) * 12 + extract(month from age(today, a.acquired_on));
  due := case when n >= a.months then a.cost_minor - a.residual_minor else (a.cost_minor - a.residual_minor) / a.months * n end;
  select coalesce(sum(t.amount_minor), 0) into posted from public.transactions t
    where t.asset_id = a.id and not exists (select 1 from public.transactions r where r.reverses_id = t.id);
  if due <= posted then raise exception 'nada a depreciar'; end if;
  insert into public.transactions (user_id, type, description, amount_minor, asset_id, idempotency_key)
    values (uid, 'depreciation', a.name, due - posted, a.id, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, business_id, amount_minor)
    values (uid, tx, 'expense', a.business_id, due - posted), (uid, tx, 'asset', a.business_id, posted - due);
end $$;

create function public.guard_asset_reversal() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.business_assets a join public.transactions t on t.asset_id = a.id where a.purchase_tx = new.reverses_id
             and not exists (select 1 from public.transactions r where r.reverses_id = t.id)) then raise exception 'tem depreciação'; end if;
  return new;
end $$;
create trigger no_reverse_depreciated before insert on public.transactions
  for each row when (new.reverses_id is not null) execute function public.guard_asset_reversal();

create function public.guard_reserve() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries e join public.businesses b on b.id = e.business_id where e.transaction_id = new.id
    and b.reserve_minor > (select coalesce(sum(amount_minor), 0) from public.ledger_entries where business_id = b.id and kind = 'cash'))
    then raise exception 'reserva do negócio'; end if;
  return null;
end $$;
create constraint trigger keep_reserve after insert on public.transactions deferrable initially deferred
  for each row when (new.type in ('distribution','capital_return')) execute function public.guard_reserve();
revoke execute on function public.asset_op(uuid,uuid,text,bigint,bigint,int,date,uuid), public.depreciate(uuid,uuid), public.guard_asset_reversal(), public.guard_reserve() from public, anon, authenticated;
grant execute on function public.asset_op(uuid,uuid,text,bigint,bigint,int,date,uuid), public.depreciate(uuid,uuid) to authenticated;

alter table public.budgets add column warn_pct int not null default 70 check (warn_pct between 1 and 100);
alter table public.savings_goals add column priority int not null default 2 check (priority between 1 and 3),
  add column monthly_minor bigint not null default 0 check (monthly_minor >= 0);
create or replace view public.budget_status with (security_invoker = true) as
  select b.id, f.name as fund, b.category, b.period, b.limit_minor::text,
    coalesce((select sum(e.amount_minor) from public.ledger_entries e join public.transactions t on t.id = e.transaction_id
      where e.fund_id = b.fund_id and e.kind = 'expense' and t.type in ('expense','refund')
        and (b.category is null or lower(trim(t.category)) = lower(trim(b.category)))
        and t.occurred_on >= date_trunc(b.period, now() at time zone 'Africa/Maputo')::date
        and not exists (select 1 from public.transactions r where r.reverses_id = t.id)), 0)::text as spent_minor, b.warn_pct
  from public.budgets b join public.funds f on f.id = b.fund_id;
create or replace view public.goal_status with (security_invoker = true) as
  select g.id, g.name, g.target_date, g.target_minor::text,
    coalesce(sum(m.amount_minor), 0)::text as saved_minor,
    (coalesce(sum(m.amount_minor) filter (where m.occurred_on >= (date_trunc('month', now() at time zone 'Africa/Maputo') - interval '3 months')::date
       and m.occurred_on < date_trunc('month', now() at time zone 'Africa/Maputo')::date), 0)::bigint / 3)::text as pace_minor,
    g.priority, g.monthly_minor::text
  from public.savings_goals g left join public.goal_movements m on m.goal_id = g.id group by g.id;
create or replace view public.business_summary with (security_invoker = true) as
  select b.id, b.name, b.capital_target_minor::text as target_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'cash'), 0)::text as cash_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'stock'), 0)::text as stock_minor,
    coalesce(-sum(e.amount_minor) filter (where e.kind = 'capital'), 0)::text as capital_minor,
    coalesce(-sum(e.amount_minor) filter (where e.kind = 'revenue'), 0)::text as revenue_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'cogs'), 0)::text as cogs_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'expense'), 0)::text as opex_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'distribution'), 0)::text as distributed_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'asset'), 0)::text as asset_minor, b.reserve_minor::text
  from public.businesses b left join public.ledger_entries e on e.business_id = b.id group by b.id;
