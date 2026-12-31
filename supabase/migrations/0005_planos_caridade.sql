create table public.budgets (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  fund_id uuid not null, category text, period text not null check (period in ('month','year')),
  limit_minor bigint not null check (limit_minor > 0),
  foreign key (user_id, fund_id) references public.funds (user_id, id));
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60), target_minor bigint not null check (target_minor > 0),
  target_date date, unique (user_id, id));
create table public.goal_movements (
  id uuid primary key, user_id uuid not null, goal_id uuid not null, amount_minor bigint not null check (amount_minor <> 0),
  occurred_on date not null default (now() at time zone 'Africa/Maputo')::date,
  foreign key (user_id, goal_id) references public.savings_goals (user_id, id) on delete cascade);
create table public.charity_records (
  transaction_id uuid primary key, user_id uuid not null, category text not null
    check (category in ('Sadaqah','Apoio à família','Mesquita','Madrassa','Projectos sociais','Outro')),
  recipient text,
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade);
do $$ declare t text; begin
  foreach t in array array['budgets','savings_goals','goal_movements','charity_records'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
grant insert, delete on public.budgets to authenticated;
grant insert on public.savings_goals to authenticated;

create or replace function public.assert_no_negative(p_user uuid) returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries where user_id = p_user and kind = 'cash'
             group by account_id, fund_id having sum(amount_minor) < 0) then raise exception 'saldo insuficiente'; end if;
  if coalesce((select sum(amount_minor) from public.goal_movements where user_id = p_user), 0) >
     coalesce((select sum(e.amount_minor) from public.ledger_entries e join public.funds f on f.id = e.fund_id
       where e.user_id = p_user and e.kind = 'cash' and f.code = 'savings'), 0) then raise exception 'saldo reservado'; end if;
end $$;

create function public.move_goal(p_goal uuid, p_amount bigint, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sem sessão'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.goal_movements where id = p_key) then return; end if;
  if not exists (select 1 from public.savings_goals where id = p_goal and user_id = uid) then raise exception 'dados inválidos'; end if;
  insert into public.goal_movements (id, user_id, goal_id, amount_minor) values (p_key, uid, p_goal, p_amount);
  if (select sum(amount_minor) from public.goal_movements where goal_id = p_goal) < 0 then raise exception 'saldo insuficiente'; end if;
  perform public.assert_no_negative(uid);
end $$;

create function public.donate(p_amount bigint, p_account uuid, p_category text, p_recipient text, p_date date, p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); f uuid;
begin
  select id into f from public.funds where user_id = uid and code = 'charity';
  perform public.record_operation('expense', p_amount, p_account, f, null, null, 0, p_category, p_date, p_key);
  insert into public.charity_records (transaction_id, user_id, category, recipient)
    select id, uid, p_category, p_recipient from public.transactions where user_id = uid and idempotency_key = p_key
    on conflict do nothing;
end $$;

create view public.budget_status with (security_invoker = true) as
  select b.id, f.name as fund, b.category, b.period, b.limit_minor::text,
    coalesce((select sum(e.amount_minor) from public.ledger_entries e join public.transactions t on t.id = e.transaction_id
      where e.fund_id = b.fund_id and e.kind = 'expense' and t.type = 'expense'
        and (b.category is null or lower(trim(t.category)) = lower(trim(b.category)))
        and t.occurred_on >= date_trunc(b.period, now() at time zone 'Africa/Maputo')::date
        and not exists (select 1 from public.transactions r where r.reverses_id = t.id)), 0)::text as spent_minor
  from public.budgets b join public.funds f on f.id = b.fund_id;
create view public.goal_status with (security_invoker = true) as
  select g.id, g.name, g.target_date, g.target_minor::text,
    coalesce(sum(m.amount_minor), 0)::text as saved_minor,
    (coalesce(sum(m.amount_minor) filter (where m.occurred_on >= (date_trunc('month', now() at time zone 'Africa/Maputo') - interval '3 months')::date
       and m.occurred_on < date_trunc('month', now() at time zone 'Africa/Maputo')::date), 0)::bigint / 3)::text as pace_minor
  from public.savings_goals g left join public.goal_movements m on m.goal_id = g.id group by g.id;
revoke all on public.budget_status, public.goal_status from anon, authenticated;
grant select on public.budget_status, public.goal_status to authenticated;
revoke execute on function public.move_goal(uuid,bigint,uuid), public.donate(bigint,uuid,text,text,date,uuid) from public, anon;
grant execute on function public.move_goal(uuid,bigint,uuid), public.donate(bigint,uuid,text,text,date,uuid) to authenticated;
