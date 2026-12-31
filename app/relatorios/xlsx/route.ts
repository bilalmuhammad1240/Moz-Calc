import type { NextRequest } from 'next/server';
import { lines } from '../../../lib/report-data';
import { xlsx } from '../../../lib/xlsx';

const decimal = (v: string) => {
  const a = v.replace('-', '').padStart(3, '0');
  return `${v.startsWith('-') ? '-' : ''}${a.slice(0, -2)}.${a.slice(-2)}`;
};

export async function GET(req: NextRequest) {
  const get = (k: string) => req.nextUrl.searchParams.get(k) ?? '';
  const [from, to] = [get('de'), get('ate')];
  if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) return new Response('Datas inválidas', { status: 400 });
  const rows = (await lines(from, to)).map((l) => [l.occurred_on, l.type, l.kind, l.description ?? '', l.account ?? '', l.fund ?? '', l.business ?? '', { number: decimal(l.amount_minor) }]);
  const file = xlsx([['Data', 'Tipo', 'Linha', 'Descrição', 'Conta', 'Fundo', 'Negócio', 'Valor MT'], ...rows]);
  return new Response(file, {
    headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="mizan-${from}-${to}.xlsx"` },
  });
}
