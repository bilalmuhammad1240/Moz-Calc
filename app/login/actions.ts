'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServer } from '../../lib/supabase';

export async function authenticate(form: FormData) {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!email || password.length < 8) redirect('/login?m=dados');
  const db = await supabaseServer();
  if (form.get('intent') === 'signup') {
    const origin = (await headers()).get('origin');
    const { error } = await db.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/auth/confirm` } });
    redirect(error ? '/login?m=registo' : '/login?m=email');
  }
  const { error } = await db.auth.signInWithPassword({ email, password });
  redirect(error ? '/login?m=falhou' : '/');
}
export async function signOut() {
  await (await supabaseServer()).auth.signOut();
  redirect('/login');
}
