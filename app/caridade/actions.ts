'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

export async function donate(f: FormData) {
  let p_amount: string;
  try { p_amount = parseMT(String(f.get('amount'))).toString(); } catch { redirect('/caridade?m=1'); }
  const { error } = await (await supabaseServer()).rpc('donate', {
    p_amount, p_account: f.get('account'), p_category: f.get('category'),
    p_recipient: String(f.get('recipient')).trim() || null, p_date: f.get('date'), p_key: f.get('key'),
  });
  if (error) redirect('/caridade?m=1');
  revalidatePath('/', 'layout');
  redirect('/caridade');
}
