import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import { formatMT } from '../../../lib/money';
import { supabaseServer } from '../../../lib/supabase';
import { Nav } from '../../nav';
import { addProduct, assetAction, moveMoney, operate } from '../actions';

export default async function Business({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const db = await supabaseServer();
  const [{ data: b }, { data: products }, { data: accounts }] = await Promise.all([
    db.from('business_summary').select('*').eq('id', id).single(),
    db.from('product_status').select('*').eq('business_id', id).order('name'),
    db.from('account_balances').select('id, name').eq('is_active', true),
  ]);
  if (!b) notFound();
  const { data: assets } = await db.from('business_assets').select('id, name').eq('business_id', id);
  const n = (v: string) => BigInt(v);
  const rows: [string, bigint][] = [
    ['Caixa do negócio', n(b.cash_minor)], ['Stock ao custo', n(b.stock_minor)], ['Equipamento líquido', n(b.asset_minor)], ['Reserva para obrigações', n(b.reserve_minor)], ['Capital contribuído', n(b.capital_minor)],
    ['Capital em falta', n(b.target_minor) > n(b.capital_minor) ? n(b.target_minor) - n(b.capital_minor) : 0n],
    ['Vendas', n(b.revenue_minor)], ['Custo das vendas', n(b.cogs_minor)], ['Lucro bruto', n(b.revenue_minor) - n(b.cogs_minor)], ['Despesas', n(b.opex_minor)],
    ['Lucro líquido', n(b.revenue_minor) - n(b.cogs_minor) - n(b.opex_minor)], ['Lucro já distribuído', n(b.distributed_minor)],
  ];
  const form = (type: string, title: string, label: string) => (
    <form action={operate} className="mt-4 grid gap-3 rounded bg-white p-4">
      <h2 className="font-semibold">{title}</h2>
      <input type="hidden" name="type" value={type} /><input type="hidden" name="business" value={id} />
      <input type="hidden" name="key" value={randomUUID()} />
      {type !== 'capital' && <>
        <label>Produto<select className="field" name="product" required>
          {products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Quantidade<input className="field" name="qty" type="number" min="1" step="1" required /></label>
      </>}
      <label>{label}<input className="field" name="amount" inputMode="decimal" required /></label>
      <label>Conta<select className="field" name="account">{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <button className="btn bg-emerald text-white">Confirmar</button>
    </form>
  );
  const list = (name: string, label: string) => <label>{label}<select className="field" name={name}>{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>;
  const money = (type: string, title: string) => (
    <form action={moveMoney} className="mt-4 grid gap-3 rounded bg-white p-4">
      <h2 className="font-semibold">{title}</h2>
      <input type="hidden" name="type" value={type} /><input type="hidden" name="business" value={id} />
      <input type="hidden" name="key" value={randomUUID()} />
      <label>Valor (MT)<input className="field" name="amount" inputMode="decimal" required /></label>
      {list('account', 'Conta')}
      {type === 'biz_transfer' && list('to', 'Para a conta')}
      {type === 'biz_expense' && <label>Descrição<input className="field" name="text" required /></label>}
      <button className="btn border border-navy">Confirmar</button>
    </form>
  );
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">{b.name}</h1>
      {m && <p role="alert" className="text-danger">Não foi possível gravar. Verifique o saldo nessa conta e o stock.</p>}
      <dl className="mt-3 rounded bg-white p-4">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="font-semibold">{formatMT(v)}</dd></div>)}
      </dl>
      <ul className="mt-3 rounded bg-white p-4">
        {products?.map((p) => <li key={p.id}>{p.name}: {p.qty} un. ({formatMT(n(p.value_minor))})</li>)}
      </ul>
      <form action={addProduct} className="mt-3 flex gap-2">
        <input type="hidden" name="business" value={id} />
        <input aria-label="Novo produto" className="field" name="name" placeholder="Novo produto" maxLength={60} required />
        <button className="btn border border-navy">Adicionar</button>
      </form>
      {form('capital', 'Contribuir capital (do fundo Negócio)', 'Valor (MT)')}
      {form('purchase', 'Comprar stock', 'Custo total com transporte (MT)')}
      {form('sale', 'Registar venda', 'Total recebido (MT)')}
      {money('biz_expense', 'Despesa do negócio')}
      {money('biz_transfer', 'Transferir entre contas')}
      {money('capital_return', 'Devolver capital ao fundo Negócio')}
      <a className="btn mt-4 flex items-center justify-center border border-emerald" href={`/negocios/${id}/lucro`}>Distribuir lucro</a>
      <form action={assetAction} className="mt-4 flex gap-2">
        <input type="hidden" name="kind" value="reserve" /><input type="hidden" name="business" value={id} />
        <input aria-label="Reserva para obrigações" className="field" name="amount" inputMode="decimal" placeholder="Reserva para obrigações (MT)" required />
        <button className="btn border border-navy">Gravar</button>
      </form>
      <form action={assetAction} className="mt-4 grid gap-3 rounded bg-white p-4">
        <h2 className="font-semibold">Comprar equipamento</h2>
        <input type="hidden" name="business" value={id} /><input type="hidden" name="key" value={randomUUID()} />
        <label>Nome<input className="field" name="name" required /></label>
        <label>Custo (MT)<input className="field" name="amount" inputMode="decimal" required /></label>
        <label>Valor no fim da vida útil (MT)<input className="field" name="residual" inputMode="decimal" defaultValue="0" /></label>
        <label>Vida útil (meses)<input className="field" name="months" type="number" min="1" max="600" required /></label>
        <label>Data da compra<input className="field" name="date" type="date" required /></label>
        {list('account', 'Conta')}
        <button className="btn border border-navy">Comprar</button>
      </form>
      {assets?.map((a: { id: string; name: string }) => (
        <form key={a.id} action={assetAction} className="mt-2 flex justify-between gap-2 rounded bg-white p-4">
          <input type="hidden" name="kind" value="depreciate" /><input type="hidden" name="business" value={id} />
          <input type="hidden" name="asset" value={a.id} /><input type="hidden" name="key" value={randomUUID()} />
          <span>{a.name}</span><button className="underline">Lançar depreciação</button>
        </form>
      ))}
      <Nav />
    </main>
  );
}
