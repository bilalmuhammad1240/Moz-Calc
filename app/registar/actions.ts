'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

export async function record(form: FormData) {
  const get = (k: string) => String(form.get(k) ?? '') || null;
  const type = get('type')!;
  const back = `/registar?t=${type}`;
  if (type === 'fund_transfer' && !form.get('confirm')) redirect(`${back}&m=confirmar`);
  let amount: string, fee: string;
  try {
    amount = parseMT(get('amount') ?? '').toString();
    fee = parseMT(get('fee') ?? '0').toString();
  } catch { redirect(`${back}&m=valor`); }
  const { error } = await (await supabaseServer()).rpc('record_operation', {
    p_type: type, p_amount: amount, p_account: get('account'), p_fund: get('fund'),
    p_to_account: get('to_account'), p_to_fund: get('to_fund'), p_fee: fee,
    p_text: get('text'), p_date: get('date'), p_key: get('key'),
  });
  if (error) redirect(`${back}&m=${error.message === 'saldo insuficiente' ? 'saldo' : error.message === 'saldo reservado' ? 'reservado' : 'erro'}`);
  revalidatePath('/', 'layout');
  redirect('/movimentos');
}
