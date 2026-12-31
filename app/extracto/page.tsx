import { formatMT } from '../../lib/money';
import { monthStart, today } from '../../lib/report';
import { lines } from '../../lib/report-data';
import { statement } from '../../lib/statement';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';

const date = (v: string | undefined, d: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d);
const pt = (d: string) => d.split('-').reverse().join('/');

export default async function Statement({ searchParams }: { searchParams: Promise<{ conta?: string; fundo?: string; de?: string; ate?: string }> }) {
  const q = await searchParams;
  const db = await supabaseServer();
  const from = date(q.de, monthStart(today())), to = date(q.ate, today());
  const [{ data: accounts }, { data: funds }, all] = await Promise.all([
    db.from('account_balances').select('name').order('name'),
    db.from('fund_balances').select('name').order('name'),
    lines('2000-01-01', to),
  ]);
  const s = statement(all, q.conta ?? '', q.fundo ?? '', from);
  const select = (label: string, name: string, value: string | undefined, list: { name: string }[] | null, any: string) => (
    <label>{label}<select className="field" name={name} defaultValue={value}>
      <option value="">{any}</option>
      {list?.map((x: { name: string }) => <option key={x.name}>{x.name}</option>)}
    </select></label>
  );
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Extracto</h1>
      <form className="mt-3 grid grid-cols-2 gap-3">
        {select('Conta', 'conta', q.conta, accounts, 'Todas')}
        {select('Fundo', 'fundo', q.fundo, funds, 'Todos')}
        <label>De<input className="field" type="date" name="de" defaultValue={from} /></label>
        <label>Até<input className="field" type="date" name="ate" defaultValue={to} /></label>
        <button className="btn col-span-2 border border-navy">Ver extracto</button>
      </form>
      <p className="mt-3 rounded bg-white p-4">Saldo anterior: {formatMT(s.opening)}<br />Saldo em {pt(to)}: <strong>{formatMT(s.closing)}</strong></p>
      <ul className="mt-3 divide-y divide-line rounded bg-white">
        {s.rows.map((r) => (
          <li key={r.id} className="p-4">
            <div className="flex justify-between gap-3"><span>{pt(r.occurred_on)} {r.description}</span><strong>{formatMT(BigInt(r.amount_minor))}</strong></div>
            <p className="text-sm">{r.account} · {r.fund ?? r.business} · saldo {formatMT(r.balance)}</p>
          </li>
        ))}
        {s.rows.length === 0 && <li className="p-4">Sem movimentos neste período.</li>}
      </ul>
      <Nav />
    </main>
  );
}
