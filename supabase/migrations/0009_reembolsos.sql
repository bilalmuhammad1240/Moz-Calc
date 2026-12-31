alter table public.transactions add column refunds_id uuid,
  add foreign key (user_id, refunds_id) references public.transactions (user_id, id),
  drop constraint transactions_type_check,
  add constraint transactions_type_check check (type in ('opening','income','expense','account_transfer','fund_transfer','swap','adjustment','reversal','capital','purchase','sale','biz_expense','biz_transfer','distribution','capital_return','refund'));

create function public.refund_expense(p_tx uuid, p_amount bigint, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.transactions; tx uuid; used bigint;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  select * into t from public.transactions where id = p_tx and user_id = uid;
  if t.id is null or t.type <> 'expense' or p_amount is null or p_amount <= 0
     or exists (select 1 from public.transactions where reverses_id = p_tx)
     or exists (select 1 from public.charity_records where transaction_id = p_tx) then raise exception 'dados inválidos'; end if;
  select coalesce(sum(r.amount_minor), 0) into used from public.transactions r
    where r.refunds_id = p_tx and not exists (select 1 from public.transactions x where x.reverses_id = r.id);
  if used + p_amount > t.amount_minor then raise exception 'acima da despesa'; end if;
  insert into public.transactions (user_id, type, description, category, amount_minor, refunds_id, idempotency_key)
    values (uid, 'refund', t.description, t.category, p_amount, p_tx, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, amount_minor)
    select uid, tx, kind, account_id, fund_id, case when kind = 'cash' then p_amount else -p_amount end
    from public.ledger_entries where transaction_id = p_tx;
  perform public.assert_no_negative(uid);
end $$;
revoke execute on function public.refund_expense(uuid,bigint,uuid) from public, anon;
grant execute on function public.refund_expense(uuid,bigint,uuid) to authenticated;

create function public.guard_refunded() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.transactions r where r.refunds_id = new.reverses_id
             and not exists (select 1 from public.transactions x where x.reverses_id = r.id))
    then raise exception 'tem reembolsos'; end if;
  return new;
end $$;
revoke execute on function public.guard_refunded() from public, anon, authenticated;
create trigger no_reverse_refunded before insert on public.transactions
  for each row when (new.reverses_id is not null) execute function public.guard_refunded();

create or replace view public.budget_status with (security_invoker = true) as
  select b.id, f.name as fund, b.category, b.period, b.limit_minor::text,
    coalesce((select sum(e.amount_minor) from public.ledger_entries e join public.transactions t on t.id = e.transaction_id
      where e.fund_id = b.fund_id and e.kind = 'expense' and t.type in ('expense','refund')
        and (b.category is null or lower(trim(t.category)) = lower(trim(b.category)))
        and t.occurred_on >= date_trunc(b.period, now() at time zone 'Africa/Maputo')::date
        and not exists (select 1 from public.transactions r where r.reverses_id = t.id)), 0)::text as spent_minor
  from public.budgets b join public.funds f on f.id = b.fund_id;
