create view public.report_lines with (security_invoker = true) as
  select e.id, t.occurred_on, t.type, t.description, e.kind, a.name as account, f.name as fund, b.name as business, e.amount_minor::text as amount_minor
  from public.ledger_entries e
  join public.transactions t on t.id = e.transaction_id
  left join public.financial_accounts a on a.id = e.account_id
  left join public.funds f on f.id = e.fund_id
  left join public.businesses b on b.id = e.business_id;
revoke all on public.report_lines from anon, authenticated;
grant select on public.report_lines to authenticated;
