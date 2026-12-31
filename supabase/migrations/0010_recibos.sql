insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('receipts','receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict do nothing;
create policy receipts_add on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create table public.attachments (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), transaction_id uuid not null,
  path text not null unique, created_at timestamptz not null default now(),
  check (path like user_id::text || '/%'),
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade);
alter table public.attachments enable row level security;
revoke all on public.attachments from anon, authenticated;
grant select on public.attachments to authenticated;
grant insert (transaction_id, path) on public.attachments to authenticated;
create policy own on public.attachments for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
