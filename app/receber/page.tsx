import { randomUUID } from 'node:crypto';
import { formatMT, parseMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Tabs, txTabs } from '../tabs';
import { Nav } from '../nav';
import { recordIncome } from './actions';

const messages: Record<string, string> = {
  valor: 'Valor inválido. Escreva, por exemplo, 1250,50.',
  soma: 'A soma dos 4 fundos tem de ser igual ao valor recebido.',
  erro: 'Não foi possível gravar. Verifique a conta, o perfil e a data.',
};
const labels = ['Pessoal', 'Negócio', 'Poupança', 'Caridade'];

export default async function Receive({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const db = await supabaseServer();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date());
  const [{ data: accounts }, { data: profiles }] = await Promise.all([
    db.from('account_balances').select('id, name').eq('is_active', true).order('name'),
    db.from('allocation_profiles').select('id, name').neq('name', 'Lucro de negócio').order('name'),
  ]);
  let amount: bigint | null = null;
  try { if (q.v) amount = parseMT(q.v); } catch {}
  let parts: string[] | null = null;
  let repeated = false;
  if (amount && q.p && q.a) {
    parts = (await db.rpc('propose_allocation', { p_profile: q.p, p_amount: amount.toString() })).data;
    const { data } = await db.from('allocations').select('transaction_id, transactions!inner(occurred_on)')
      .eq('income_minor', amount.toString()).eq('transactions.occurred_on', q.d).limit(1);
    repeated = !!data?.length;
  }
  const message = q.m ? messages[q.m] : q.v && !amount ? messages.valor : null;
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Nova transacção</h1>
      <Tabs active="in" items={txTabs} />
      <a className="underline" href="/perfis">Alterar percentagens</a>
      {message && <p role="alert" className="mt-3 rounded bg-white p-3 text-danger">{message}</p>}
      <form className="mt-3 grid gap-3">
        <label>Valor (MT)<input className="field" name="v" inputMode="decimal" defaultValue={q.v} required /></label>
        <label>Fonte<select className="field" name="p" defaultValue={q.p}>
          {profiles?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Conta que recebe<select className="field" name="a" defaultValue={q.a} required>
          {accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Data<input className="field" type="date" name="d" max={today} defaultValue={q.d ?? today} required /></label>
        <label>Descrição (opcional)<input className="field" name="n" maxLength={120} defaultValue={q.n} /></label>
        <button className="btn border border-navy">Calcular divisão</button>
      </form>
      {parts && amount && (
        <form action={recordIncome} className="mt-6 grid gap-3 rounded bg-white p-4" key={`${q.v}-${q.p}`}>
          <h2 className="font-semibold">Divisão de {formatMT(amount)}</h2>
          <p>Ainda nada foi gravado. Pode ajustar os valores.</p>
          {repeated && <p role="alert" className="text-danger">Já existe um rendimento deste valor nesta data. Confirme que não é repetido.</p>}
          {['a', 'p', 'v', 'd', 'n'].map((k) => <input key={k} type="hidden" name={k} value={q[k] ?? ''} />)}
          <input type="hidden" name="key" value={randomUUID()} />
          {labels.map((label, i) => (
            <label key={label}>{label}<input className="field" name={`x${i}`} inputMode="decimal"
              defaultValue={formatMT(BigInt(parts[i])).slice(0, -3)} /></label>
          ))}
          <button className="btn bg-emerald text-white">Confirmar e gravar</button>
        </form>
      )}
      <Nav />
    </main>
  );
}
