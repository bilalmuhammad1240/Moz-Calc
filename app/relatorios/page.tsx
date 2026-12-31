import { formatMT } from '../../lib/money';
import { byCategory, monthStart, today, totals } from '../../lib/report';
import { lines } from '../../lib/report-data';
import { Nav } from '../nav';

const date = (v: string | undefined, d: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d);

export default async function Reports({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const q = await searchParams;
  const now = today();
  const from = date(q.de, monthStart(now)), to = date(q.ate, now);
  const [period, history] = await Promise.all([lines(from, to), lines(monthStart(now, 5), now)]);
  const t = totals(period);
  const current = history.filter((l) => l.occurred_on >= monthStart(now));
  const past = byCategory(history.filter((l) => l.occurred_on < monthStart(now) && l.occurred_on >= monthStart(now, 3)));
  const unusual = byCategory(current).flatMap(([name, v]) => {
    const average = (past.find((p) => p[0] === name)?.[1] ?? 0n) / 3n;
    return average > 0n && v * 2n > average * 3n ? [{ name, v, average }] : [];
  });
  const c = totals(current);
  const months = [5, 4, 3, 2, 1, 0].map((back) => {
    const start = monthStart(now, back);
    return { start, ...totals(history.filter((l) => l.occurred_on.startsWith(start.slice(0, 7)))) };
  });
  const top = months.reduce((max, x) => [x.income, x.expense, max].reduce((a, b) => (b > a ? b : a)), 1n);
  const width = (v: bigint) => ({ width: `${Number(((v > 0n ? v : 0n) * 100n) / top)}%` });
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Relatórios</h1>
      <form className="mt-3 grid grid-cols-2 gap-3">
        <label>De<input className="field" type="date" name="de" defaultValue={from} /></label>
        <label>Até<input className="field" type="date" name="ate" defaultValue={to} /></label>
        <button className="btn col-span-2 border border-navy">Ver período</button>
      </form>
      <p className="mt-3 rounded bg-white p-4">Rendimento pessoal: {formatMT(t.income)}<br />Despesas externas: {formatMT(t.expense)}<br />
        Vendas dos negócios: {formatMT(t.revenue)}<br />Lucro líquido dos negócios: {formatMT(t.profit)}</p>
      <a className="underline" href={`/relatorios/csv?de=${from}&ate=${to}`}>Exportar CSV</a>{' · '}<a className="underline" href={`/relatorios/xlsx?de=${from}&ate=${to}`}>Exportar Excel</a>
      <h2 className="mt-6 font-semibold">Últimos 6 meses</h2>
      <ul className="mt-2 rounded bg-white p-4">
        {months.map((x) => (
          <li key={x.start} className="mb-3 text-sm">{x.start.slice(5, 7)}/{x.start.slice(0, 4)}: recebeu {formatMT(x.income)}, gastou {formatMT(x.expense)}
            <div className="h-2 rounded bg-emerald" style={width(x.income)} />
            <div className="mt-1 h-2 rounded bg-danger" style={width(x.expense)} />
          </li>
        ))}
      </ul>
      <h2 className="mt-6 font-semibold">Despesas por categoria</h2>
      <ul className="mt-2 rounded bg-white p-4">
        {byCategory(period).map(([name, v]) => (
          <li key={name} className="mb-2">{name}: {formatMT(v)}
            {t.expense > 0n && v > 0n && <div className="h-2 rounded bg-emerald" style={{ width: `${Number((v * 100n) / t.expense)}%` }} />}</li>
        ))}
      </ul>
      <h2 className="mt-6 font-semibold">Análise deste mês (desde {monthStart(now).split('-').reverse().join('/')})</h2>
      <ul className="mt-2 rounded bg-white p-4">
        <li>{c.income > 0n ? `Gastou ${(c.expense * 100n) / c.income}% do rendimento: ${formatMT(c.expense)} de ${formatMT(c.income)}.` : `Sem rendimento registado; despesas de ${formatMT(c.expense)}.`}</li>
        {unusual.map((u) => <li key={u.name} className="text-danger">“{u.name}”: {formatMT(u.v)}, acima da média mensal dos 3 meses anteriores ({formatMT(u.average)}).</li>)}
      </ul>
      <Nav />
    </main>
  );
}
