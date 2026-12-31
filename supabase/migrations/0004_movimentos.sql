alter table public.transactions
  add column amount_minor bigint, add column category text, add column reverses_id uuid unique,
  add foreign key (user_id, reverses_id) references public.transactions (user_id, id),
  drop constraint transactions_type_check,
  add constraint transactions_type_check check (type in ('opening','income','expense','account_transfer','fund_transfer','swap','adjustment','reversal'));
alter table public.ledger_entries drop constraint ledger_entries_kind_check,
  add constraint ledger_entries_kind_check check (kind in ('cash','opening','income','expense','reclass','adjustment'));

create function public.assert_no_negative(p_user uuid) returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries where user_id = p_user and kind = 'cash'
             group by account_id, fund_id having sum(amount_minor) < 0) then raise exception 'saldo insuficiente'; end if;
end $$;

-- p_amount: valor da operação; na reconciliação é o saldo contado na conta.
create function public.record_operation(p_type text, p_amount bigint, p_account uuid, p_fund uuid,
  p_to_account uuid, p_to_fund uuid, p_fee bigint, p_text text, p_date date, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tx uuid; a bigint := p_amount; fee bigint := coalesce(p_fee, 0);
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.transactions where user_id = uid and idempotency_key = p_key) then return; end if;
  if p_type is null or p_type not in ('expense','account_transfer','fund_transfer','swap','adjustment')
     or a is null or a < 0 or fee < 0 or p_date is null or p_date > (now() at time zone 'Africa/Maputo')::date
     then raise exception 'dados inválidos'; end if;
  if p_type = 'adjustment' then
    a := a - coalesce((select sum(amount_minor) from public.ledger_entries where user_id = uid and account_id = p_account), 0);
    if coalesce(trim(p_text), '') = '' then raise exception 'indique o motivo'; end if;
  end if;
  if a = 0 or (p_type <> 'adjustment' and a < 0)
     or (p_type in ('account_transfer','swap') and (p_to_account is null or p_to_account = p_account))
     or (p_type in ('fund_transfer','swap') and (p_to_fund is null or p_to_fund = p_fund))
     then raise exception 'dados inválidos'; end if;
  insert into public.transactions (user_id, type, occurred_on, description, category, amount_minor, idempotency_key)
    values (uid, p_type, p_date, p_text, case when p_type = 'expense' then p_text end, a, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, amount_minor)
  select uid, tx, l.kind, l.acc, l.fund, l.amt from (values
    ('expense','cash',p_account,p_fund,-a), ('expense','expense',null,p_fund,a),
    ('account_transfer','cash',p_account,p_fund,-a-fee), ('account_transfer','cash',p_to_account,p_fund,a),
    ('account_transfer','expense',null,p_fund,fee),
    ('fund_transfer','cash',p_account,p_fund,-a), ('fund_transfer','reclass',null,p_fund,a),
    ('fund_transfer','cash',p_account,p_to_fund,a), ('fund_transfer','reclass',null,p_to_fund,-a),
    ('swap','cash',p_account,p_fund,a), ('swap','cash',p_to_account,p_fund,-a),
    ('swap','cash',p_to_account,p_to_fund,a), ('swap','cash',p_account,p_to_fund,-a),
    ('adjustment','cash',p_account,p_fund,a), ('adjustment','adjustment',null,p_fund,-a)
  ) l(type, kind, acc, fund, amt) where l.type = p_type and l.amt <> 0;
  perform public.assert_no_negative(uid);
end $$;

create function public.reverse_transaction(p_tx uuid, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.transactions; tx uuid;
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select * into t from public.transactions where id = p_tx and user_id = uid;
  if t.id is null or t.type = 'reversal' then raise exception 'dados inválidos'; end if;
  if exists (select 1 from public.transactions where reverses_id = p_tx) then return; end if;
  insert into public.transactions (user_id, type, description, amount_minor, reverses_id, idempotency_key)
    values (uid, 'reversal', 'Estorno', t.amount_minor, p_tx, p_key) returning id into tx;
  insert into public.ledger_entries (user_id, transaction_id, kind, account_id, fund_id, amount_minor)
    select uid, tx, kind, account_id, fund_id, -amount_minor from public.ledger_entries where transaction_id = p_tx;
  perform public.assert_no_negative(uid);
end $$;

create view public.movements with (security_invoker = true) as
  select t.id, t.type, t.occurred_on, t.created_at, t.description,
    coalesce(t.amount_minor, (select sum(e.amount_minor) from public.ledger_entries e
      where e.transaction_id = t.id and e.kind = 'cash'))::text as amount_minor,
    exists (select 1 from public.transactions r where r.reverses_id = t.id) as reversed
  from public.transactions t;
revoke all on public.movements from anon, authenticated;
grant select on public.movements to authenticated;
revoke execute on function public.assert_no_negative(uuid), public.record_operation(text,bigint,uuid,uuid,uuid,uuid,bigint,text,date,uuid),
  public.reverse_transaction(uuid,uuid) from public, anon, authenticated;
grant execute on function public.record_operation(text,bigint,uuid,uuid,uuid,uuid,bigint,text,date,uuid),
  public.reverse_transaction(uuid,uuid) to authenticated;
