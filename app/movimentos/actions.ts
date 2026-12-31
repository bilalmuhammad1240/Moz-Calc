'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

export async function reverse(form: FormData) {
  const { error } = await (await supabaseServer()).rpc('reverse_transaction', {
    p_tx: String(form.get('id')), p_key: String(form.get('key')),
  });
  if (error) redirect('/movimentos?m=1');
  revalidatePath('/', 'layout');
  redirect('/movimentos');
}

export async function refund(form: FormData) {
  let p_amount: string;
  try { p_amount = parseMT(String(form.get('amount'))).toString(); } catch { redirect('/movimentos?m=r'); }
  const { error } = await (await supabaseServer()).rpc('refund_expense', {
    p_tx: String(form.get('id')), p_amount, p_key: String(form.get('key')),
  });
  if (error) redirect('/movimentos?m=r');
  revalidatePath('/', 'layout');
  redirect('/movimentos');
}

export async function attach(form: FormData) {
  const file = form.get('file') as File | null;
  const ext: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
  if (!file || !file.size || file.size > 5 * 1024 * 1024 || !ext[file.type]) redirect('/movimentos?m=f');
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  const id = String(form.get('id'));
  const path = `${data.user?.id}/${id}/${crypto.randomUUID()}.${ext[file.type]}`;
  const up = await db.storage.from('receipts').upload(path, file, { contentType: file.type });
  if (up.error || (await db.from('attachments').insert({ transaction_id: id, path })).error) redirect('/movimentos?m=f');
  revalidatePath('/movimentos');
  redirect('/movimentos');
}
