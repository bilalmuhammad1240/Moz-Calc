'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '../../lib/supabase';

export async function reverse(form: FormData) {
  const { error } = await (await supabaseServer()).rpc('reverse_transaction', {
    p_tx: String(form.get('id')), p_key: String(form.get('key')),
  });
  if (error) redirect('/movimentos?m=1');
  revalidatePath('/', 'layout');
  redirect('/movimentos');
}
