'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

export async function recordIncome(form: FormData) {
  const get = (k: string) => String(form.get(k) ?? '');
  const back = `/receber?${new URLSearchParams({ a: get('a'), p: get('p'), v: get('v'), d: get('d'), n: get('n') })}`;
  let amount: string, parts: string[];
  try {
    amount = parseMT(get('v')).toString();
    parts = [0, 1, 2, 3].map((i) => parseMT(get(`x${i}`) || '0').toString());
  } catch { redirect(`${back}&m=valor`); }
  const { error } = await (await supabaseServer()).rpc('record_income', {
    p_account: get('a'), p_profile: get('p'), p_amount: amount, p_parts: parts,
    p_date: get('d'), p_description: get('n') || null, p_key: get('key'),
  });
  if (error) redirect(`${back}&m=${error.message === 'soma errada' ? 'soma' : 'erro'}`);
  revalidatePath('/', 'layout');
  redirect('/?ok=1');
}
