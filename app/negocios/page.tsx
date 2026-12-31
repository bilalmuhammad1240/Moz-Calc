import Link from 'next/link';
import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { addBusiness } from './actions';

export default async function Businesses({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data } = await (await supabaseServer()).from('business_summary').select('id, name').order('name');
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Negócios</h1>
      {m && <p role="alert" className="text-danger">Não foi possível gravar. Verifique o nome e o valor.</p>}
      <ul className="mt-3 divide-y divide-line rounded bg-white">
        {data?.map((b) => <li key={b.id}><Link className="block p-4" href={`/negocios/${b.id}`}>{b.name}</Link></li>)}
      </ul>
      <form action={addBusiness} className="mt-4 grid gap-3">
        <label>Nome do negócio<input className="field" name="name" maxLength={60} required /></label>
        <label>Capital inicial pretendido (MT)<input className="field" name="target" inputMode="decimal" /></label>
        <button className="btn bg-emerald text-white">Criar negócio</button>
      </form>
      <p className="mt-6"><a className="underline" href="/simulador">Simulador de investimento</a></p>
      <Nav />
    </main>
  );
}
