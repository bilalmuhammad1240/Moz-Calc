import { randomUUID } from 'node:crypto';
import { formatMT, parseMT } from '../../../../lib/money';
import { supabaseServer } from '../../../../lib/supabase';
import { Nav } from '../../../nav';
import { moveMoney } from '../../actions';

export default async function Profit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string; a?: string }> }) {
  const { id } = await params;
  const { v, a } = await searchParams;
  const db = await supabaseServer();
  const [{ data: accounts }, { data: profile }] = await Promise.all([
    db.from('account_balances').select('id, name').eq('is_active', true),
    db.from('allocation_profiles').select('id').eq('name', 'Lucro de negócio').single(),
  ]);
  let amount = 0n;
  try { if (v) amount = parseMT(v); } catch {}
  const parts: string[] | null = amount > 0n
    ? (await db.rpc('propose_allocation', { p_profile: profile?.id, p_amount: amount.toString() })).data : null;
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Distribuir lucro</h1>
      <form className="mt-3 grid gap-3">
        <label>Valor (MT)<input className="field" name="v" defaultValue={v} inputMode="decimal" required /></label>
        <label>Conta<select className="field" name="a" defaultValue={a}>{accounts?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <button className="btn border border-navy">Calcular divisão</button>
      </form>
      {parts && (
        <form action={moveMoney} key={v} className="mt-4 grid gap-3 rounded bg-white p-4">
          <p>Divisão de {formatMT(amount)}. Ainda nada foi gravado.</p>
          <input type="hidden" name="type" value="distribution" /><input type="hidden" name="business" value={id} />
          <input type="hidden" name="account" value={a} /><input type="hidden" name="amount" value={v} />
          <input type="hidden" name="profile" value={profile?.id} /><input type="hidden" name="key" value={randomUUID()} />
          {['Pessoal', 'Negócio', 'Poupança', 'Caridade'].map((label, i) => (
            <label key={label}>{label}<input className="field" name={`x${i}`} defaultValue={formatMT(BigInt(parts[i])).slice(0, -3)} /></label>
          ))}
          <button className="btn bg-emerald text-white">Confirmar distribuição</button>
        </form>
      )}
      <Nav />
    </main>
  );
}
