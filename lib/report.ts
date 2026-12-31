export type Line = { id: number; occurred_on: string; type: string; description: string | null; kind: string;
  account: string | null; fund: string | null; business: string | null; amount_minor: string };

/** Rendimento e despesa externa pessoais. Transferências não contam; estornos anulam o original. */
export function totals(lines: Line[]) {
  let income = 0n, expense = 0n, revenue = 0n, cost = 0n;
  for (const l of lines) {
    const v = BigInt(l.amount_minor);
    if (l.kind === 'income') income -= v;
    if (l.kind === 'expense' && !l.business) expense += v;
    if (l.kind === 'revenue') revenue -= v;
    if (l.kind === 'cogs' || (l.kind === 'expense' && l.business)) cost += v;
  }
  return { income, expense, revenue, profit: revenue - cost };
}

export function byCategory(lines: Line[]) {
  const map = new Map<string, bigint>();
  for (const l of lines) if (l.kind === 'expense' && !l.business) {
    const k = (l.description ?? '').trim().toLowerCase() || 'sem categoria';
    map.set(k, (map.get(k) ?? 0n) + BigInt(l.amount_minor));
  }
  return [...map].sort((a, b) => (b[1] > a[1] ? 1 : -1));
}

/** Primeiro dia do mês, n meses antes da data AAAA-MM-DD. */
export function monthStart(day: string, back = 0) {
  const d = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 - back, 1));
  return d.toISOString().slice(0, 10);
}
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date());
