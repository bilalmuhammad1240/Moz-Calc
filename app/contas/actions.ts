'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

export async function createAccount(form: FormData) {
  let values: string[];
  try {
    values = ['personal', 'business', 'savings', 'charity'].map((k) => parseMT(String(form.get(k) || '0')).toString());
  } catch { redirect('/contas?m=valor'); }
  const [p_personal, p_business, p_savings, p_charity] = values;
  const { error } = await (await supabaseServer()).rpc('create_account', {
    p_name: String(form.get('name')), p_type: String(form.get('type')),
    p_personal, p_business, p_savings, p_charity, p_key: String(form.get('key')),
  });
  if (error) redirect(error.code === '23505' ? '/contas?m=nome' : '/contas?m=erro');
  revalidatePath('/', 'layout');
  redirect('/contas');
}

export async function setActive(form: FormData) {
  const { error } = await (await supabaseServer()).from('financial_accounts')
    .update({ is_active: form.get('active') === 'true' }).eq('id', String(form.get('id')));
  if (error) redirect('/contas?m=saldo');
  revalidatePath('/contas');
}
