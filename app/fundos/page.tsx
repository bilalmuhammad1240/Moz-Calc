import { formatMT } from '../../lib/money';
import { fundStyle, order } from '../../lib/funds';
import { monthStart, today } from '../../lib/report';
import { lines } from '../../lib/report-data';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';

export default async function Funds() {
  const db = await supabaseServer();
  const [{ data: funds }, { data: goals }, month] = await Promise.all([
    db.from('fund_balances').select('code, name, balance_minor'),
    db.from('goal_status').select('saved_minor'),
    lines(monthStart(today()), today()),
  ]);
  const reserved = (goals ?? []).reduce<bigint>((t, g) => t + BigInt(g.saved_minor), 0n);
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Fundos</h1>
      {order.map((code) => {
        const f = funds?.find((x) => x.code === code);
        const balance = BigInt(f?.balance_minor ?? '0');
        const held = code === 'savings' ? reserved : 0n;
        const spent = month.filter((l) => l.kind === 'expense' && !l.business && l.fund === f?.name).reduce((t, l) => t + BigInt(l.amount_minor), 0n);
        return (
          <section key={code} className="mb-3 bg-white p-4" style={{ borderLeft: `6px solid ${fundStyle[code].color}` }}>
            <h2>{fundStyle[code].label}</h2>
            <p className="text-2xl font-bold">{formatMT(balance)}</p>
            <div className="mt-2 grid grid-cols-2 text-sm">
              <p>Disponível<br /><strong>{formatMT(balance - held)}</strong></p>
              <p>{code === 'savings' ? 'Reservado' : code === 'charity' ? 'Doado este mês' : 'Gasto este mês'}<br /><strong>{formatMT(code === 'savings' ? held : spent)}</strong></p>
            </div>
          </section>
        );
      })}
      <Nav />
    </main>
  );
}
