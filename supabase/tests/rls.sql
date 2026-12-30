-- Correr no SQL Editor de um projecto de TESTE. Não grava nada (rollback).
begin;
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','a@teste.mz'),
 ('00000000-0000-0000-0000-00000000000b','b@teste.mz');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.financial_accounts (name, type) values ('M-Pesa','mpesa');
do $$ begin
  assert (select count(*) from public.funds) = 4, 'A deve ver só os seus 4 fundos';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.financial_accounts) = 0, 'B não pode ver contas de A';
  assert (select count(*) from public.audit_logs) = 0, 'B não pode ver auditoria de A';
end $$;
select 'RLS OK' as resultado;
rollback;
