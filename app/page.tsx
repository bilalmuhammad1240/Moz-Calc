import { supabaseServer } from '../lib/supabase';
import { formatMT } from '../lib/money';
import { Nav } from './nav';
import { signOut } from './login/actions';

export default async function Home() {
  const db = await supabaseServer();
  const { data: funds, error } = await db.from('fund_balances').select('id, name, balance_minor').order('name');
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-navy">Mizan Finance</h1>
        <form action={signOut}><button className="btn text-navy">Sair</button></form>
      </header>
      {funds && (
        <p className="mt-6 rounded bg-navy p-4 text-white">Dinheiro total<br />
          <strong className="text-2xl">{formatMT(funds.reduce((t, f) => t + BigInt(f.balance_minor), 0n))}</strong></p>
      )}
      <h2 className="mt-6 font-semibold">Os seus fundos</h2>
      {error ? (
        <p role="alert" className="mt-2 text-danger">Não foi possível carregar os fundos. Actualize a página.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded bg-white">
          {funds?.map((f) => <li key={f.id} className="flex justify-between gap-3 p-4"><span>{f.name}</span><strong>{formatMT(BigInt(f.balance_minor))}</strong></li>)}
        </ul>
      )}
      <Nav />
    </main>
  );
}
