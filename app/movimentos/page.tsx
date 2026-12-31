import { randomUUID } from 'node:crypto';
import { formatMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { attach, refund, reverse } from './actions';

const names: Record<string, string> = {
  opening: 'Saldo inicial', income: 'Rendimento', expense: 'Despesa', account_transfer: 'Entre contas',
  fund_transfer: 'Entre fundos', swap: 'Troca', adjustment: 'Reconciliação', reversal: 'Estorno', capital: 'Capital para negócio', purchase: 'Compra de stock', sale: 'Venda', asset: 'Compra de equipamento', depreciation: 'Depreciação', refund: 'Reembolso', biz_expense: 'Despesa do negócio', biz_transfer: 'Transferência do negócio', distribution: 'Distribuição de lucro', capital_return: 'Devolução de capital',
};

export default async function Movements({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data } = await (await supabaseServer()).from('movements').select('*')
    .order('created_at', { ascending: false }).limit(100);
  const { data: files } = await (await supabaseServer()).from('attachments').select('id, transaction_id');
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Histórico</h1>
      {m === 'f' && <p role="alert" className="mt-3 text-danger">Não foi possível anexar. Use imagem ou PDF até 5 MB.</p>}
      {m && m !== 'f' && <p role="alert" className="mt-3 text-danger">{m === 'r' ? 'Não foi possível reembolsar: o valor não pode passar o da despesa.' : 'Não foi possível estornar: o dinheiro já foi usado ou há reembolsos activos.'}</p>}
      <ul className="mt-3 divide-y divide-line rounded bg-white">
        {data?.map((x) => (
          <li key={x.id} className="p-4">
            <div className="flex justify-between gap-3">
              <span>{names[x.type]}{x.reversed && ' (estornado)'}</span>
              <strong>{formatMT(BigInt(x.amount_minor ?? '0'))}</strong>
            </div>
            <p className="text-sm">{x.occurred_on.split('-').reverse().join('/')} {x.description}</p>
            {files?.filter((f: { transaction_id: string }) => f.transaction_id === x.id).map((f: { id: string }, i: number) => (
              <a key={f.id} className="mr-3 underline" href={`/recibos/${f.id}`}>Recibo {i + 1}</a>
            ))}
            <details><summary className="underline">Anexar recibo</summary>
              <form action={attach} className="mt-2 grid gap-2">
                <input type="hidden" name="id" value={x.id} />
                <input aria-label="Ficheiro do recibo" className="field" type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required />
                <button className="btn border border-navy">Enviar</button>
              </form>
            </details>
            {!x.reversed && x.type === 'expense' && (
              <details><summary className="underline">Reembolso</summary>
                <form action={refund} className="mt-2 flex gap-2">
                  <input type="hidden" name="id" value={x.id} /><input type="hidden" name="key" value={randomUUID()} />
                  <input aria-label="Valor reembolsado" className="field" name="amount" inputMode="decimal" placeholder="Valor" required />
                  <button className="btn border border-navy">Registar</button>
                </form>
              </details>
            )}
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
