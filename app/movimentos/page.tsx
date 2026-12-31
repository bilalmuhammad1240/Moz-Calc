import { randomUUID } from 'node:crypto';
import { formatMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { reverse } from './actions';

const names: Record<string, string> = {
  opening: 'Saldo inicial', income: 'Rendimento', expense: 'Despesa', account_transfer: 'Entre contas',
  fund_transfer: 'Entre fundos', swap: 'Troca', adjustment: 'Reconciliação', reversal: 'Estorno', capital: 'Capital para negócio', purchase: 'Compra de stock', sale: 'Venda', biz_expense: 'Despesa do negócio', biz_transfer: 'Transferência do negócio', distribution: 'Distribuição de lucro', capital_return: 'Devolução de capital',
};

export default async function Movements({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data } = await (await supabaseServer()).from('movements').select('*')
    .order('created_at', { ascending: false }).limit(100);
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Histórico</h1>
      {m && <p role="alert" className="mt-3 text-danger">Não foi possível estornar: esse dinheiro já foi usado.</p>}
      <ul className="mt-3 divide-y divide-line rounded bg-white">
        {data?.map((x) => (
          <li key={x.id} className="p-4">
            <div className="flex justify-between gap-3">
              <span>{names[x.type]}{x.reversed && ' (estornado)'}</span>
              <strong>{formatMT(BigInt(x.amount_minor ?? '0'))}</strong>
            </div>
            <p className="text-sm">{x.occurred_on.split('-').reverse().join('/')} {x.description}</p>
            {!x.reversed && x.type !== 'reversal' && (
              <details><summary className="underline">Estornar</summary>
                <form action={reverse}>
                  <input type="hidden" name="id" value={x.id} /><input type="hidden" name="key" value={randomUUID()} />
                  <button className="btn mt-2 border border-danger text-danger">Confirmar estorno</button>
                </form>
              </details>
            )}
          </li>
        ))}
        {data?.length === 0 && <li className="p-4">Ainda não há movimentos.</li>}
      </ul>
      <Nav />
    </main>
  );
}
