import Link from 'next/link';
import { formatMT } from '../lib/money';
import { fundStyle, order } from '../lib/funds';
import { monthStart, today, totals } from '../lib/report';
import { lines } from '../lib/report-data';
import { supabaseServer } from '../lib/supabase';
import { Nav } from './nav';

export default async function Home() {
  const db = await supabaseServer();
  const [{ data: funds, error }, { data: accounts }, { data: goals }, month] = await Promise.all([
    db.from('fund_balances').select('code, balance_minor'),
    db.from('account_balances').select('id, name, balance_minor').eq('is_active', true).order('name'),
    db.from('goal_status').select('saved_minor'),
    lines(monthStart(today()), today()).then(totals),
  ]);
  if (error) return <main className="p-4"><p role="alert" className="text-danger">Não foi possível carregar. Actualize a página.</p></main>;
  const total = (accounts ?? []).reduce<bigint>((t, a) => t + BigInt(a.balance_minor), 0n);
  const personal = (funds ?? []).reduce<bigint>((t, f) => t + BigInt(f.balance_minor), 0n);
  const reserved = (goals ?? []).reduce<bigint>((t, g) => t + BigInt(g.saved_minor), 0n);
  const list = order.map((code) => ({ code, ...fundStyle[code], value: BigInt(funds?.find((f) => f.code === code)?.balance_minor ?? '0') }));
  const pct = (v: bigint) => (personal > 0n ? Number((v * 100n) / personal) : 0);
  let at = 0;
  const donut = list.map((f) => `${f.color} ${at}% ${(at += pct(f.value))}%`).join(', ');
  return (
    <main className="mx-auto max-w-lg pb-24">
      <header className="bg-navy px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-10 text-white">
        <h1 className="plain text-2xl font-bold">Mizan <span className="text-emerald">Finance</span></h1>
      </header>
      <div className="-mt-6 rounded-t-3xl bg-soft p-4">
        <p className="text-sm">Património em dinheiro</p>
        <p className="text-3xl font-bold">{formatMT(total)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-navy p-4 text-sm text-white">
          <p>Disponível nos fundos<br /><strong className="text-lg">{formatMT(personal - reserved)}</strong></p>
          <p className="text-right">Reservado em metas<br /><strong className="text-lg">{formatMT(reserved)}</strong></p>
          <p className="col-span-2">Este mês: recebeu {formatMT(month.income)}, gastou {formatMT(month.expense)}</p>
        </div>
        <h2 className="mt-5 flex justify-between font-semibold">Distribuição dos fundos<Link className="text-sm text-emerald" href="/fundos">Ver detalhes</Link></h2>
        <div className="mt-2 flex items-center gap-4 bg-white p-4">
          <div aria-hidden className="grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{ background: personal > 0n ? `conic-gradient(${donut}, #e4e8ee 0)` : '#e4e8ee' }}>
            <div className="h-14 w-14 rounded-full bg-white" /></div>
          <ul className="flex-1 text-sm">
            {list.map((f) => <li key={f.code} className="flex justify-between gap-2"><span><span style={{ color: f.color }}>● </span>{f.label}</span><strong>{formatMT(f.value)}</strong></li>)}
          </ul>
        </div>
        <h2 className="mt-5 flex justify-between font-semibold">As minhas contas<Link className="text-sm text-emerald" href="/contas">Ver todas</Link></h2>
        <ul className="mt-2 divide-y divide-line bg-white">
          {accounts?.map((a) => <li key={a.id} className="flex justify-between gap-3 p-4"><span>{a.name}</span><strong>{formatMT(BigInt(a.balance_minor))}</strong></li>)}
        </ul>
        <Link href="/receber" className="btn mt-4 flex items-center justify-center bg-emerald text-white">+ Nova transacção</Link>
      </div>
      <Nav />
    </main>
  );
}
