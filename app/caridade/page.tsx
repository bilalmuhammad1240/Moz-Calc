import { randomUUID } from 'node:crypto';
import { formatMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { donate } from './actions';

export default async function Charity({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const db = await supabaseServer();
  const [{ data: fund }, { data: accounts }, { data: records }, { data: moves }] = await Promise.all([
    db.from('fund_balances').select('balance_minor').eq('code', 'charity').single(),
    db.from('account_balances').select('id, name').eq('is_active', true),
    db.from('charity_records').select('*'),
    db.from('movements').select('id, occurred_on, amount_minor, reversed').eq('type', 'expense').order('occurred_on', { ascending: false }),
  ]);
  const list = (moves ?? []).flatMap((x) => {
    const r = records?.find((c) => c.transaction_id === x.id);
    return r && !x.reversed ? [{ ...x, ...r }] : [];
  });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date());
  const total = (prefix: string) => list.filter((x) => x.occurred_on.startsWith(prefix)).reduce((t, x) => t + BigInt(x.amount_minor), 0n);
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Caridade</h1>
      {m && <p role="alert" className="text-danger">Não foi possível gravar. Verifique o valor e o saldo da Caridade nessa conta.</p>}
      <p className="rounded-2xl bg-navy p-4 text-white">Disponível<br /><strong className="text-3xl">{formatMT(BigInt(fund?.balance_minor ?? '0'))}</strong></p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <p className="bg-white p-3">Doado este mês<br /><strong>{formatMT(total(today.slice(0, 7)))}</strong></p>
        <p className="bg-white p-3">Doado este ano<br /><strong>{formatMT(total(today.slice(0, 4)))}</strong></p>
      </div>
      <form action={donate} className="mt-3 grid gap-3">
        <input type="hidden" name="key" value={randomUUID()} />
        <label>Valor (MT)<input className="field" name="amount" inputMode="decimal" required /></label>
        <label>Conta<select className="field" name="account">{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Categoria<select className="field" name="category">
          {['Sadaqah', 'Apoio à família', 'Mesquita', 'Madrassa', 'Projectos sociais', 'Outro'].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Beneficiário (opcional)<input className="field" name="recipient" /></label>
        <label>Data<input className="field" type="date" name="date" defaultValue={today} max={today} required /></label>
        <button className="btn bg-emerald text-white">Registar doação</button>
      </form>
      <ul className="mt-6 divide-y divide-line rounded bg-white">
        {list.map((x) => <li key={x.id} className="p-4">{x.occurred_on.split('-').reverse().join('/')} · {x.category} · {x.recipient} <strong>{formatMT(BigInt(x.amount_minor))}</strong></li>)}
      </ul>
      <Nav />
    </main>
  );
}
