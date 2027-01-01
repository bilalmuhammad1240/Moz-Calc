import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { supabaseServer } from '../../lib/supabase';
import { Tabs, txTabs } from '../tabs';
import { Nav } from '../nav';
import { record } from './actions';

const types: Record<string, string> = {
  expense: 'Despesa', account_transfer: 'Entre contas', fund_transfer: 'Entre fundos', swap: 'Troca', adjustment: 'Reconciliar',
};
const messages: Record<string, string> = {
  valor: 'Valor inválido. Escreva, por exemplo, 1250,50.',
  saldo: 'Saldo insuficiente nesse fundo dentro dessa conta. Use Troca ou escolha outra conta.',
  reservado: 'Esse dinheiro da Poupança está reservado em metas. Retire primeiro da meta.',
  confirmar: 'Confirme que quer mover dinheiro entre fundos.',
  erro: 'Não foi possível gravar. Verifique os campos (origem e destino têm de ser diferentes).',
};

export default async function Register({ searchParams }: { searchParams: Promise<{ t?: string; m?: string }> }) {
  const q = await searchParams;
  const t = q.t && types[q.t] ? q.t : 'expense';
  const db = await supabaseServer();
  const [{ data: accounts }, { data: funds }] = await Promise.all([
    db.from('account_balances').select('id, name').eq('is_active', true).order('name'),
    db.from('fund_balances').select('id, name').order('name'),
  ]);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date());
  const select = (label: string, name: string, list: { id: string; name: string }[] | null) => (
    <label>{label}<select className="field" name={name} required>
      {list?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
  );
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Registar: {types[t]}</h1>
      <Tabs active={t === 'expense' ? 'out' : 'move'} items={txTabs} />
      <div className="mt-3 flex flex-wrap gap-3">
        {Object.entries(types).map(([k, v]) => <Link key={k} className="underline" href={`/registar?t=${k}`}>{v}</Link>)}
      </div>
      {q.m && messages[q.m] && <p role="alert" className="mt-3 rounded bg-white p-3 text-danger">{messages[q.m]}</p>}
      {t === 'swap' && <p className="mt-3">A primeira conta passa a ter mais dinheiro do primeiro fundo, por troca com o segundo fundo. Os saldos totais não mudam.</p>}
      <form action={record} key={t} className="mt-3 grid gap-3">
        <input type="hidden" name="type" value={t} />
        <input type="hidden" name="key" value={randomUUID()} />
        <label>{t === 'adjustment' ? 'Saldo contado na conta (MT)' : 'Valor (MT)'}<input className="field" name="amount" inputMode="decimal" required /></label>
        {select(t === 'account_transfer' ? 'Da conta' : 'Conta', 'account', accounts)}
        {select(t === 'adjustment' ? 'Fundo que recebe a diferença' : 'Fundo', 'fund', funds)}
        {(t === 'account_transfer' || t === 'swap') && select(t === 'swap' ? 'Trocar com a conta' : 'Para a conta', 'to_account', accounts)}
        {(t === 'fund_transfer' || t === 'swap') && select(t === 'swap' ? 'Fundo dado em troca' : 'Para o fundo', 'to_fund', funds)}
        {t === 'account_transfer' && <label>Taxa (MT)<input className="field" name="fee" inputMode="decimal" placeholder="0" /></label>}
        <label>{t === 'expense' ? 'Categoria / descrição' : t === 'adjustment' ? 'Motivo' : 'Descrição'}
          <input className="field" name="text" maxLength={120} required={t === 'expense' || t === 'adjustment'} /></label>
        <label>Data<input className="field" type="date" name="date" defaultValue={today} max={today} required /></label>
        {t === 'fund_transfer' && <label><input type="checkbox" name="confirm" /> Confirmo a mudança entre fundos</label>}
        <button className="btn bg-emerald text-white">Confirmar</button>
      </form>
      <Nav />
    </main>
  );
}
