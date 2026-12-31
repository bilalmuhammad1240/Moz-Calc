import { formatMT, parseMT } from '../../lib/money';
import { Nav } from '../nav';

const fields = [['c', 'Capital inicial (MT)'], ['p', 'Preço de venda por unidade (MT)'], ['u', 'Custo por unidade (MT)'], ['f', 'Custos fixos por mês (MT)'], ['q', 'Unidades vendidas por mês']];

export default async function Simulator({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await searchParams;
  let r: null | { even: bigint | null; rows: [string, bigint, bigint, bigint | null][] } = null;
  try {
    const [c, p, u, f] = ['c', 'p', 'u', 'f'].map((k) => parseMT(s[k] ?? ''));
    const q = BigInt(s.q), margin = p - u;
    r = {
      even: margin > 0n ? (f + margin - 1n) / margin : null,
      rows: ([['Pessimista (-20%)', 80n], ['Base', 100n], ['Optimista (+20%)', 120n]] as const).map(([name, pct]) => {
        const units = (q * pct) / 100n, profit = units * margin - f;
        return [name, units * p, profit, profit > 0n ? (c + profit - 1n) / profit : null];
      }),
    };
  } catch {}
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Simulador (projecção)</h1>
      <form className="mt-3 grid gap-3">
        {fields.map(([k, label]) => <label key={k}>{label}<input className="field" name={k} defaultValue={s[k]} inputMode="decimal" required /></label>)}
        <button className="btn bg-emerald text-white">Simular</button>
      </form>
      {s.c && !r && <p role="alert" className="mt-3 text-danger">Verifique os valores.</p>}
      {r && <>
        <p className="mt-4">Ponto de equilíbrio: {r.even === null ? 'não existe, o preço não cobre o custo' : `${r.even} unidades por mês`}</p>
        {r.rows.map(([name, revenue, profit, months]) => (
          <div key={name} className="mt-3 rounded bg-white p-4">
            <h2 className="font-semibold">{name}</h2>
            <p>Receita: {formatMT(revenue)}<br />Lucro por mês: {formatMT(profit)}<br />Recuperação: {months === null ? 'não recupera' : `${months} meses`}</p>
          </div>
        ))}
        <p className="mt-3 text-sm">Riscos a considerar: vendas abaixo do previsto, subida do custo e stock parado. Nada disto é gravado.</p>
      </>}
      <Nav />
    </main>
  );
}
