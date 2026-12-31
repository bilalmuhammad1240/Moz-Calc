create table public.businesses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60), capital_target_minor bigint not null default 0 check (capital_target_minor >= 0),
  unique (user_id, name), unique (user_id, id));
create table public.products (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), business_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 60), unique (user_id, id), unique (business_id, name),
  foreign key (user_id, business_id) references public.businesses (user_id, id) on delete cascade);
create table public.inventory_movements (
  transaction_id uuid primary key, user_id uuid not null, product_id uuid not null,
  qty bigint not null check (qty <> 0), value_minor bigint not null,
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade,
  foreign key (user_id, product_id) references public.products (user_id, id));
do $$ declare t text; begin
  foreach t in array array['businesses','products','inventory_movements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
grant insert (name, capital_target_minor) on public.businesses to authenticated;
grant insert (business_id, name) on public.products to authenticated;

alter table public.ledger_entries alter column fund_id drop not null, add column business_id uuid,
  add foreign key (user_id, business_id) references public.businesses (user_id, id),
  add constraint one_owner check (num_nonnulls(fund_id, business_id) = 1),
  drop constraint ledger_entries_kind_check,
  add constraint ledger_entries_kind_check check (kind in ('cash','opening','income','expense','reclass','adjustment','investment','capital','stock','revenue','cogs'));
alter table public.transactions drop constraint transactions_type_check,
  add constraint transactions_type_check check (type in ('opening','income','expense','account_transfer','fund_transfer','swap','adjustment','reversal','capital','purchase','sale'));

create or replace function public.check_balanced() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries where transaction_id = new.transaction_id
             group by fund_id, business_id having sum(amount_minor) <> 0) then
    raise exception 'lançamentos desequilibrados';
  end if;
  return null;
end $$;

create or replace function public.assert_no_negative(p_user uuid) returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries where user_id = p_user and kind = 'cash'
             group by account_id, fund_id, business_id having sum(amount_minor) < 0) then raise exception 'saldo insuficiente'; end if;
  if coalesce((select sum(amount_minor) from public.goal_movements where user_id = p_user), 0) >
     coalesce((select sum(e.amount_minor) from public.ledger_entries e join public.funds f on f.id = e.fund_id
       where e.user_id = p_user and e.kind = 'cash' and f.code = 'savings'), 0) then raise exception 'saldo reservado'; end if;
  if exists (select 1 from public.inventory_movements where user_id = p_user group by product_id
             having sum(qty) < 0 or sum(value_minor) < 0 or (sum(qty) = 0 and sum(value_minor) <> 0)) then raise exception 'stock insuficiente'; end if;
end $$;

create or replace function public.reverse_transaction(p_tx uuid, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.transactions; tx uuid;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select * into t from public.transactions where id = p_tx and user_id = uid;
  if t.id is null or t.type = 'reversal' then raise exception 'dados inválidos'; end if;
  if exists (select 1 from public.transactions where reverses_id = p_tx) then return; end if;
  -- Uma compra com movimentos posteriores do produto não se estorna: alteraria o custo médio.
  if t.type = 'purchase' and exists (
     select 1 from public.inventory_movements m join public.inventory_movements n on n.product_id = m.product_id and n.transaction_id <> m.transaction_id
     join public.transactions x on x.id = n.transaction_id
     where m.transaction_id = p_tx and x.created_at >= t.created_at and x.type <> 'reversal'
       and not exists (select 1 from public.transactions r where r.reverses_id = x.id)) then raise exception 'stock insuficiente'; end if;
  insert into public.transactions (user_id, type, description, amount_minor, reverses_id, idempotency_key)
    values (uid, 'reversal', 'Estorno', t.amount_minor, p_tx, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, business_id, amount_minor)
    select uid, tx, kind, account_id, fund_id, business_id, -amount_minor from public.ledger_entries where transaction_id = p_tx;
  insert into public.inventory_movements select tx, uid, product_id, -qty, -value_minor
    from public.inventory_movements where transaction_id = p_tx;
  perform public.assert_no_negative(uid);
end $$;

create function public.business_op(p_type text, p_business uuid, p_account uuid, p_product uuid, p_qty bigint,
  p_amount bigint, p_date date, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tx uuid; f uuid; q bigint; v bigint; c bigint := 0; label text;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  select name into label from public.businesses where id = p_business and user_id = uid;
  if label is null or p_type is null or p_type not in ('capital','purchase','sale') or p_amount is null or p_amount <= 0
     or p_date is null or p_date > (now() at time zone 'Africa/Maputo')::date
     or not exists (select 1 from public.financial_accounts where id = p_account and user_id = uid and is_active)
     then raise exception 'dados inválidos'; end if;
  if p_type <> 'capital' then
    if p_qty is null or p_qty <= 0 or not exists (select 1 from public.products where id = p_product and business_id = p_business and user_id = uid)
      then raise exception 'dados inválidos'; end if;
  end if;
  if p_type = 'sale' then
    select coalesce(sum(qty),0), coalesce(sum(value_minor),0) into q, v from public.inventory_movements where product_id = p_product;
    if p_qty > q then raise exception 'stock insuficiente'; end if;
    c := round(v::numeric * p_qty / q);
  end if;
  select id into f from public.funds where user_id = uid and code = 'business';
  insert into public.transactions (user_id, type, occurred_on, description, amount_minor, idempotency_key)
    values (uid, p_type, p_date, label, p_amount, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, business_id, amount_minor)
  select uid, tx, l.kind, l.acc, l.fund, l.biz, l.amt from (values
    ('capital','cash',p_account,f,null::uuid,-p_amount), ('capital','investment',null,f,null,p_amount),
    ('capital','cash',p_account,null,p_business,p_amount), ('capital','capital',null,null,p_business,-p_amount),
    ('purchase','cash',p_account,null,p_business,-p_amount), ('purchase','stock',null,null,p_business,p_amount),
    ('sale','cash',p_account,null,p_business,p_amount), ('sale','revenue',null,null,p_business,-p_amount),
    ('sale','cogs',null,null,p_business,c), ('sale','stock',null,null,p_business,-c)
  ) l(type, kind, acc, fund, biz, amt) where l.type = p_type and l.amt <> 0;
  if p_type <> 'capital' then
    insert into public.inventory_movements values (tx, uid, p_product,
      case when p_type = 'sale' then -p_qty else p_qty end, case when p_type = 'sale' then -c else p_amount end);
  end if;
  perform public.assert_no_negative(uid);
end $$;
revoke execute on function public.business_op(text,uuid,uuid,uuid,bigint,bigint,date,uuid) from public, anon;
grant execute on function public.business_op(text,uuid,uuid,uuid,bigint,bigint,date,uuid) to authenticated;

create view public.business_summary with (security_invoker = true) as
  select b.id, b.name, b.capital_target_minor::text as target_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'cash'), 0)::text as cash_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'stock'), 0)::text as stock_minor,
    coalesce(-sum(e.amount_minor) filter (where e.kind = 'capital'), 0)::text as capital_minor,
    coalesce(-sum(e.amount_minor) filter (where e.kind = 'revenue'), 0)::text as revenue_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'cogs'), 0)::text as cogs_minor
  from public.businesses b left join public.ledger_entries e on e.business_id = b.id group by b.id;
create view public.product_status with (security_invoker = true) as
  select p.id, p.business_id, p.name, coalesce(sum(m.qty), 0)::text as qty, coalesce(sum(m.value_minor), 0)::text as value_minor
  from public.products p left join public.inventory_movements m on m.product_id = p.id group by p.id;
revoke all on public.business_summary, public.product_status from anon, authenticated;
grant select on public.business_summary, public.product_status to authenticated;
