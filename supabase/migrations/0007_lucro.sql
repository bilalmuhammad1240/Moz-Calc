alter table public.ledger_entries drop constraint ledger_entries_kind_check,
  add constraint ledger_entries_kind_check check (kind in ('cash','opening','income','expense','reclass','adjustment','investment','capital','stock','revenue','cogs','distribution'));
alter table public.transactions drop constraint transactions_type_check,
  add constraint transactions_type_check check (type in ('opening','income','expense','account_transfer','fund_transfer','swap','adjustment','reversal','capital','purchase','sale','biz_expense','biz_transfer','distribution','capital_return'));
insert into public.allocation_profiles (user_id, name) select id, 'Lucro de negócio' from public.profiles on conflict do nothing;
create or replace function public.add_default_profiles() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.allocation_profiles (user_id, name)
  select new.id, unnest(array['Salário','Outro rendimento pessoal','Rendimento ocasional','Personalizado','Lucro de negócio']);
  return new;
end $$;
create or replace view public.business_summary with (security_invoker = true) as
  select b.id, b.name, b.capital_target_minor::text as target_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'cash'), 0)::text as cash_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'stock'), 0)::text as stock_minor,
    coalesce(-sum(e.amount_minor) filter (where e.kind = 'capital'), 0)::text as capital_minor,
    coalesce(-sum(e.amount_minor) filter (where e.kind = 'revenue'), 0)::text as revenue_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'cogs'), 0)::text as cogs_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'expense'), 0)::text as opex_minor,
    coalesce(sum(e.amount_minor) filter (where e.kind = 'distribution'), 0)::text as distributed_minor
  from public.businesses b left join public.ledger_entries e on e.business_id = b.id group by b.id;

create function public.business_money(p_type text, p_business uuid, p_account uuid, p_to uuid, p_amount bigint,
  p_profile uuid, p_parts bigint[], p_text text, p_date date, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tx uuid; f uuid; profit bigint; capital bigint;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  if p_type is null or p_type not in ('biz_expense','biz_transfer','distribution','capital_return') or p_amount is null or p_amount <= 0
     or p_date is null or p_date > (now() at time zone 'Africa/Maputo')::date
     or not exists (select 1 from public.businesses where id = p_business and user_id = uid)
     or not exists (select 1 from public.financial_accounts where id = p_account and user_id = uid)
     or (p_type = 'biz_transfer' and (p_to = p_account or not exists (select 1 from public.financial_accounts where id = p_to and user_id = uid and is_active)))
     then raise exception 'dados inválidos'; end if;
  select coalesce(-sum(amount_minor) filter (where kind = 'revenue'), 0) - coalesce(sum(amount_minor) filter (where kind in ('cogs','expense','distribution')), 0),
         coalesce(-sum(amount_minor) filter (where kind = 'capital'), 0)
    into profit, capital from public.ledger_entries where business_id = p_business and user_id = uid;
  if p_type = 'distribution' then
    if p_amount > profit then raise exception 'acima do lucro'; end if;
    if p_parts is null or cardinality(p_parts) <> 4 or array_position(p_parts, null) is not null or 0 > any(p_parts)
       or (select sum(x) from unnest(p_parts) x) <> p_amount
       or not exists (select 1 from public.allocation_profiles where id = p_profile and user_id = uid) then raise exception 'soma errada'; end if;
  end if;
  if p_type = 'capital_return' and p_amount > capital then raise exception 'acima do capital'; end if;
  select id into f from public.funds where user_id = uid and code = 'business';
  insert into public.transactions (user_id, type, occurred_on, description, amount_minor, idempotency_key)
    values (uid, p_type, p_date, p_text, p_amount, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, business_id, amount_minor)
  select uid, tx, l.kind, l.acc, l.fund, l.biz, l.amt from (values
    ('biz_expense','cash',p_account,null::uuid,p_business,-p_amount), ('biz_expense','expense',null,null,p_business,p_amount),
    ('biz_transfer','cash',p_account,null,p_business,-p_amount), ('biz_transfer','cash',p_to,null,p_business,p_amount),
    ('distribution','cash',p_account,null,p_business,-p_amount), ('distribution','distribution',null,null,p_business,p_amount),
    ('capital_return','cash',p_account,null,p_business,-p_amount), ('capital_return','capital',null,null,p_business,p_amount),
    ('capital_return','cash',p_account,f,null,p_amount), ('capital_return','investment',null,f,null,-p_amount)
  ) l(type, kind, acc, fund, biz, amt) where l.type = p_type;
  if p_type = 'distribution' then
    insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, amount_minor)
    select uid, tx, s.kind, case when s.kind = 'cash' then p_account end, fu.id, v.amount * s.sign
    from unnest(array['personal','business','savings','charity'], p_parts) v(code, amount)
    join public.funds fu on fu.user_id = uid and fu.code = v.code
    cross join (values ('cash', 1), ('income', -1)) s(kind, sign) where v.amount > 0;
    insert into public.allocations values (tx, uid, p_profile, p_amount, public.propose_allocation(p_profile, p_amount)::bigint[], p_parts);
  end if;
  perform public.assert_no_negative(uid);
end $$;
revoke execute on function public.business_money(text,uuid,uuid,uuid,bigint,uuid,bigint[],text,date,uuid) from public, anon;
grant execute on function public.business_money(text,uuid,uuid,uuid,bigint,uuid,bigint[],text,date,uuid) to authenticated;
