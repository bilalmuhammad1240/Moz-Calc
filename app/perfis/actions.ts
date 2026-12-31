'use server';
import { redirect } from 'next/navigation';
import { parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';

export async function saveProfile(form: FormData) {
  let bp: number[];
  // "50" lido com 2 casas decimais dá 5000 pontos base
  try { bp = [0, 1, 2, 3].map((i) => Number(parseMT(String(form.get(`x${i}`) || '0')))); }
  catch { redirect('/perfis?m=soma'); }
  if (bp.reduce((a, b) => a + b, 0) !== 10000) redirect('/perfis?m=soma');
  if (bp[3] === 0 && !form.get('nocharity')) redirect('/perfis?m=caridade');
  const [personal_bp, business_bp, savings_bp, charity_bp] = bp;
  const { error } = await (await supabaseServer()).from('allocation_profiles')
    .update({ personal_bp, business_bp, savings_bp, charity_bp }).eq('id', String(form.get('id')));
  redirect(error ? '/perfis?m=erro' : '/perfis?m=ok');
}
