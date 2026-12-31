import { supabaseServer } from '../lib/supabase';
import { formatMT } from '../lib/money';
import { monthStart, today, totals } from '../lib/report';
import { lines } from '../lib/report-data';
import { Nav } from './nav';
import { signOut } from './login/actions';

export default async function Home() {
  const db = await supabaseServer();
  const { data: funds, error } = await db.from('fund_balances').select('id, name, balance_minor').order('name');
  const { data: accounts } = await db.from('account_balances').select('balance_minor');
  const month = totals(await lines(monthStart(today()), today()));
  const { data: biz } = await db.from('business_summary').select('cash_minor, stock_minor, asset_minor');
  const { data: goals } = await db.from('goal_status').select('saved_minor');
  const sum = (v: string[]) => v.reduce((t, x) => t + BigInt(x), 0n);
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-navy">Mizan Finance</h1>
        <form action={signOut}><button className="btn text-navy">Sair</button></form>
      </header>
      {funds && (
        <p className="mt-6 rounded bg-navy p-4 text-white">Dinheiro total<br />
          <strong className="text-2xl">{formatMT((accounts ?? []).reduce((t, a) => t + BigInt(a.balance_minor), 0n))}</strong></p>
      )}
      <p className="mt-3 rounded bg-white p-4">Este mês: rendimento {formatMT(month.income)}, despesas {formatMT(month.expense)}<br />
        Reservado em metas: {formatMT(sum(goals?.map((g) => g.saved_minor) ?? []))}<br />
        Dinheiro dos negócios: {formatMT(sum(biz?.map((b) => b.cash_minor) ?? []))}<br />
        Portefólio (caixa + stock + equipamento): {formatMT(sum(biz?.flatMap((b) => [b.cash_minor, b.stock_minor, b.asset_minor]) ?? []))}</p>
      <h2 className="mt-6 font-semibold">Os seus fundos</h2>
      {error ? (
        <p role="alert" className="mt-2 text-danger">Não foi possível carregar os fundos. Actualize a página.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded bg-white">
          {funds?.map((f) => <li key={f.id} className="p-4"><div className="flex justify-between gap-3"><span>{f.name}</span><strong>{formatMT(BigInt(f.balance_minor))}</strong></div>
            <div className="mt-2 h-2 rounded bg-emerald" style={{ width: `${Number((BigInt(f.balance_minor) * 100n) / (funds.reduce((t, x) => t + BigInt(x.balance_minor), 0n) || 1n))}%` }} /></li>)}
        </ul>
      )}
      <p className="mt-6 flex flex-wrap gap-6 underline"><a href="/offline">Registar sem internet</a><a href="/extracto">Extractos</a><a href="/relatorios">Relatórios</a><a href="/negocios">Negócios</a><a href="/planos">Orçamentos e metas</a><a href="/caridade">Caridade</a></p>
      <Nav />
    </main>
  );
}
