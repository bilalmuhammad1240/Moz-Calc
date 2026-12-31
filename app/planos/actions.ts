'use server';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

const money = (v: FormDataEntryValue | null) => {
  try { return parseMT(String(v ?? '')).toString(); } catch { redirect('/planos?m=1'); }
};
const done = (error: unknown) => redirect(error ? '/planos?m=1' : '/planos');

export async function addBudget(f: FormData) {
  const { error } = await (await supabaseServer()).from('budgets').insert({
    fund_id: f.get('fund'), category: String(f.get('category')).trim() || null, period: f.get('period'), limit_minor: money(f.get('limit')), warn_pct: Number(f.get('warn') || 70),
  });
  done(error);
}
export async function removeBudget(f: FormData) {
  const { error } = await (await supabaseServer()).from('budgets').delete().eq('id', String(f.get('id')));
  done(error);
}
export async function addGoal(f: FormData) {
  const { error } = await (await supabaseServer()).from('savings_goals').insert({
    name: f.get('name'), target_minor: money(f.get('target')), target_date: f.get('date') || null, priority: Number(f.get('priority')), monthly_minor: money(f.get('monthly') || '0'),
  });
  done(error);
}
export async function moveGoal(f: FormData) {
  const sign = f.get('dir') === 'out' ? '-' : '';
  const { error } = await (await supabaseServer()).rpc('move_goal', {
    p_goal: f.get('id'), p_amount: sign + money(f.get('amount')), p_key: f.get('key'),
  });
  done(error);
}
