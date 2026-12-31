import type { NextRequest } from 'next/server';
import { lines } from '../../../lib/report-data';

// Texto que começa por = + - @ seria lido pelo Excel como fórmula.
const text = (v: string | null) => `"${(v ?? '').replace(/^([=+\-@])/, "'$1").replaceAll('"', '""')}"`;
const amount = (v: string) => {
  const a = v.replace('-', '').padStart(3, '0');
  return `${v.startsWith('-') ? '-' : ''}${a.slice(0, -2)},${a.slice(-2)}`;
};

export async function GET(req: NextRequest) {
  const get = (k: string) => req.nextUrl.searchParams.get(k) ?? '';
  const [from, to] = [get('de'), get('ate')];
  if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) return new Response('Datas inválidas', { status: 400 });
  const rows = (await lines(from, to)).map((l) =>
    [l.occurred_on, l.type, l.kind, text(l.description), text(l.account), text(l.fund), text(l.business), amount(l.amount_minor)].join(';'));
  return new Response('\ufeffData;Tipo;Linha;Descrição;Conta;Fundo;Negócio;Valor MT\r\n' + rows.join('\r\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="mizan-${from}-${to}.csv"` },
  });
}
