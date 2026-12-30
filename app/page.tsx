import { supabaseServer } from '../lib/supabase';
import { signOut } from './login/actions';

export default async function Home() {
  const db = await supabaseServer();
  const { data: funds, error } = await db.from('funds').select('id, name').order('name');
  return (
    <main className="mx-auto max-w-lg p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-navy">Mizan Finance</h1>
        <form action={signOut}><button className="btn text-navy">Sair</button></form>
      </header>
      <h2 className="mt-6 font-semibold">Os seus fundos</h2>
      {error ? (
        <p role="alert" className="mt-2 text-danger">Não foi possível carregar os fundos. Actualize a página.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded bg-white">
          {funds?.map((f) => <li key={f.id} className="p-4">{f.name}</li>)}
        </ul>
      )}
    </main>
  );
}
