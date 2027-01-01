import Link from 'next/link';
import { formatMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { addBusiness } from './actions';

export default async function Businesses({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data } = await (await supabaseServer()).from('business_summary').select('*').order('name');
  const profit = (b: { revenue_minor: string; cogs_minor: string; opex_minor: string }) => BigInt(b.revenue_minor) - BigInt(b.cogs_minor) - BigInt(b.opex_minor);
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Negócios</h1>
      {m && <p role="alert" className="text-danger">Não foi possível gravar. Verifique o nome e o valor.</p>}
      <p className="mb-3 rounded-2xl bg-navy p-4 text-white">Lucro líquido total<br /><strong className="text-3xl">{formatMT((data ?? []).reduce<bigint>((sum, b) => sum + profit(b), 0n))}</strong></p>
      <h2 className="font-semibold">Os meus negócios</h2>
      <ul className="mt-3 divide-y divide-line rounded bg-white">
        {data?.map((b) => <li key={b.id}><Link className="block p-4" href={`/negocios/${b.id}`}><span className="flex justify-between gap-3"><strong>{b.name}</strong><strong className={profit(b) < 0n ? 'text-danger' : 'text-emerald'}>{formatMT(profit(b))}</strong></span>
          <span className="text-sm">Vendas {formatMT(BigInt(b.revenue_minor))} · Caixa {formatMT(BigInt(b.cash_minor))}</span></Link></li>)}
      </ul>
      <form action={addBusiness} className="mt-4 grid gap-3">
        <label>Nome do negócio<input className="field" name="name" maxLength={60} required /></label>
        <label>Capital inicial pretendido (MT)<input className="field" name="target" inputMode="decimal" /></label>
        <button className="btn bg-emerald text-white">Criar negócio</button>
      </form>
      <p className="mt-6"><a className="underline" href="/simulador">Simulador de investimento</a></p>
      <Nav />
    </main>
  );
}
