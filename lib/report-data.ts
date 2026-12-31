import type { Line } from './report';
import { supabaseServer } from './supabase';

export async function lines(from: string, to: string) {
  const db = await supabaseServer();
  const all: Line[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from('report_lines').select('*')
      .gte('occurred_on', from).lte('occurred_on', to).order('id').range(i, i + 999);
    if (error || !data) throw new Error('Não foi possível carregar o relatório.');
    all.push(...(data as Line[]));
    if (data.length < 1000) return all;
  }
}
