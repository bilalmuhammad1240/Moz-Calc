'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

const money = (v: FormDataEntryValue | null, back: string) => {
  try { return parseMT(String(v || '0')).toString(); } catch { redirect(`${back}?m=1`); }
};
function finish(error: unknown, back: string): never {
  if (error) redirect(`${back}?m=1`);
  revalidatePath('/', 'layout');
  redirect(back);
}
export async function addBusiness(f: FormData) {
  const { error } = await (await supabaseServer()).from('businesses')
    .insert({ name: f.get('name'), capital_target_minor: money(f.get('target'), '/negocios') });
  finish(error, '/negocios');
}
export async function addProduct(f: FormData) {
  const back = `/negocios/${f.get('business')}`;
  const { error } = await (await supabaseServer()).from('products').insert({ business_id: f.get('business'), name: f.get('name') });
  finish(error, back);
}
export async function operate(f: FormData) {
  const back = `/negocios/${f.get('business')}`;
  const { error } = await (await supabaseServer()).rpc('business_op', {
    p_type: f.get('type'), p_business: f.get('business'), p_account: f.get('account'),
    p_product: f.get('product'), p_qty: f.get('qty'), p_amount: money(f.get('amount'), back),
    p_date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date()), p_key: f.get('key'),
  });
  finish(error, back);
}

export async function moveMoney(f: FormData) {
  const back = `/negocios/${f.get('business')}`;
  const type = String(f.get('type'));
  const { error } = await (await supabaseServer()).rpc('business_money', {
    p_type: type, p_business: f.get('business'), p_account: f.get('account'), p_to: f.get('to'),
    p_amount: money(f.get('amount'), back), p_profile: f.get('profile'),
    p_parts: type === 'distribution' ? [0, 1, 2, 3].map((i) => money(f.get(`x${i}`), back)) : null,
    p_text: f.get('text'), p_date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date()), p_key: f.get('key'),
  });
  finish(error, back);
}

export async function assetAction(f: FormData) {
  const back = `/negocios/${f.get('business')}`;
  const db = await supabaseServer();
  const kind = f.get('kind');
  const { error } = kind === 'reserve'
    ? await db.from('businesses').update({ reserve_minor: money(f.get('amount'), back) }).eq('id', String(f.get('business')))
    : kind === 'depreciate'
      ? await db.rpc('depreciate', { p_asset: f.get('asset'), p_key: f.get('key') })
      : await db.rpc('asset_op', {
          p_business: f.get('business'), p_account: f.get('account'), p_name: f.get('name'), p_cost: money(f.get('amount'), back),
          p_residual: money(f.get('residual'), back), p_months: f.get('months'), p_date: f.get('date'), p_key: f.get('key'),
        });
  finish(error, back);
}
