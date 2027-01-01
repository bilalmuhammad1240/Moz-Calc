import { randomUUID } from 'node:crypto';
import { formatMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { addBudget, addGoal, moveGoal, removeBudget } from './actions';

export default async function Plans({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const db = await supabaseServer();
  const [{ data: budgets }, { data: goals }, { data: funds }] = await Promise.all([
    db.from('budget_status').select('*'), db.from('goal_status').select('*').order('priority'), db.from('fund_balances').select('id, name').order('name'),
  ]);
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      {m && <p role="alert" className="text-danger">Não foi possível gravar. Verifique o valor e o saldo disponível na Poupança.</p>}
      <h1 className="text-xl font-semibold">Orçamentos</h1>
      {budgets?.map((b) => {
        const pct = Number((BigInt(b.spent_minor) * 100n) / BigInt(b.limit_minor));
        return (
          <div key={b.id} className="mt-3 rounded bg-white p-4">
            <p className="font-semibold">{b.category ?? b.fund} ({b.period === 'month' ? 'mês' : 'ano'})</p>
            <p>{formatMT(BigInt(b.spent_minor))} de {formatMT(BigInt(b.limit_minor))} ({pct}%)</p>
            <div className="my-2 h-2 rounded bg-line"><div className={`h-2 rounded ${pct >= b.warn_pct ? 'bg-danger' : 'bg-emerald'}`} style={{ width: `${Math.max(0, Math.min(pct, 100))}%` }} /></div>
            {pct >= b.warn_pct && <p role="alert" className="text-danger">{pct >= 100 ? 'Limite atingido.' : pct >= 90 ? 'Acima de 90%.' : `Acima de ${b.warn_pct}%.`}</p>}
            <form action={removeBudget}><input type="hidden" name="id" value={b.id} /><button className="underline">Remover</button></form>
          </div>
        );
      })}
      <form action={addBudget} className="mt-3 grid gap-3">
        <label>Fundo<select className="field" name="fund">{funds?.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label>Categoria (vazio = todas)<input className="field" name="category" /></label>
        <label>Período<select className="field" name="period"><option value="month">Mensal</option><option value="year">Anual</option></select></label>
        <label>Limite (MT)<input className="field" name="limit" inputMode="decimal" required /></label>
        <label>Avisar a partir de (%)<input className="field" name="warn" type="number" min="1" max="100" defaultValue="70" /></label>
        <button className="btn border border-navy">Criar orçamento</button>
      </form>
      <h2 id="metas" className="mt-8 text-xl font-semibold">Metas de poupança</h2>
      <p className="mt-2 rounded-2xl bg-navy p-4 text-white">Total reservado<br /><strong className="text-2xl">{formatMT((goals ?? []).reduce<bigint>((sum, g) => sum + BigInt(g.saved_minor), 0n))}</strong></p>
      {goals?.map((g) => {
        const saved = BigInt(g.saved_minor), target = BigInt(g.target_minor), pace = BigInt(g.pace_minor);
        const left = target > saved ? target - saved : 0n;
        return (
          <div key={g.id} className="mt-3 rounded bg-white p-4">
            <p className="font-semibold">{g.name}: {Number((saved * 100n) / target)}%</p>
            <div className="my-2 h-2 rounded bg-line"><div className="h-2 rounded bg-emerald" style={{ width: `${Math.min(Number((saved * 100n) / target), 100)}%` }} /></div>
            <p>{formatMT(saved)} de {formatMT(target)}{g.target_date && ` até ${g.target_date.split('-').reverse().join('/')}`}</p>
            <p className="text-sm">{left === 0n ? 'Meta atingida.' : pace > 0n ? `Projecção: cerca de ${(left + pace - 1n) / pace} meses.` : 'Ainda sem histórico para projectar a data.'}</p>
            <p className="text-sm">Prioridade: {['alta', 'média', 'baixa'][g.priority - 1]}. Contribuição mensal planeada: {formatMT(BigInt(g.monthly_minor))}</p>
            <form action={moveGoal} className="mt-2 flex gap-2">
              <input type="hidden" name="id" value={g.id} /><input type="hidden" name="key" value={randomUUID()} />
              <input aria-label="Valor" className="field" name="amount" inputMode="decimal" placeholder="Valor" required />
              <button className="btn bg-emerald text-white">Reservar</button>
              <button className="btn border border-line" name="dir" value="out">Retirar</button>
            </form>
          </div>
        );
      })}
      <form action={addGoal} className="mt-3 grid gap-3">
        <label>Nome da meta<input className="field" name="name" maxLength={60} required /></label>
        <label>Valor alvo (MT)<input className="field" name="target" inputMode="decimal" required /></label>
        <label>Data alvo (opcional)<input className="field" type="date" name="date" /></label>
        <label>Prioridade<select className="field" name="priority" defaultValue="2"><option value="1">Alta</option><option value="2">Média</option><option value="3">Baixa</option></select></label>
        <label>Contribuição mensal (MT)<input className="field" name="monthly" inputMode="decimal" /></label>
        <button className="btn border border-navy">Criar meta</button>
      </form>
      <Nav />
    </main>
  );
}
