import { randomUUID } from 'node:crypto';
import { formatMT } from '../../lib/money';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { createAccount, setActive } from './actions';

const messages: Record<string, string> = {
  valor: 'Valor inválido. Escreva, por exemplo, 1250,50 (sem pontos nos milhares).',
  nome: 'Já existe uma conta com esse nome.',
  erro: 'Não foi possível gravar. Tente novamente.',
  saldo: 'Só pode desactivar uma conta com saldo zero.',
};
const funds = [['personal', 'Pessoal'], ['business', 'Negócio'], ['savings', 'Poupança'], ['charity', 'Caridade']];

export default async function Accounts({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data, error } = await (await supabaseServer()).from('account_balances').select('*').order('name');
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Contas</h1>
      {m && messages[m] && <p role="alert" className="mt-3 rounded bg-white p-3 text-danger">{messages[m]}</p>}
      {error && <p role="alert" className="mt-3 text-danger">Não foi possível carregar as contas.</p>}
      <ul className="mt-3 divide-y divide-line rounded bg-white">
        {data?.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 p-4">
            <span>{a.name}{!a.is_active && ' (inactiva)'}<br /><strong>{formatMT(BigInt(a.balance_minor))}</strong></span>
            <form action={setActive}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="active" value={String(!a.is_active)} />
              <button className="btn border border-line">{a.is_active ? 'Desactivar' : 'Activar'}</button>
            </form>
          </li>
        ))}
        {data?.length === 0 && <li className="p-4">Ainda não tem contas. Crie a primeira abaixo.</li>}
      </ul>
      <h2 className="mt-6 font-semibold">Nova conta</h2>
      <form action={createAccount} className="mt-2 grid gap-3">
        <input type="hidden" name="key" value={randomUUID()} />
        <label>Nome<input className="field" name="name" maxLength={60} required /></label>
        <label>Tipo<select className="field" name="type">
          <option value="cash">Dinheiro físico</option><option value="mpesa">M-Pesa</option>
          <option value="emola">e-Mola</option><option value="bank">Banco</option><option value="other">Outra</option>
        </select></label>
        <p>Saldo actual, repartido pelos fundos (MT):</p>
        {funds.map(([code, label]) => (
          <label key={code}>{label}<input className="field" name={code} inputMode="decimal" placeholder="0" /></label>
        ))}
        <button className="btn bg-emerald text-white">Criar conta</button>
      </form>
      <Nav />
    </main>
  );
}
