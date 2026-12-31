import { supabaseServer } from '../../lib/supabase';
import { Nav } from '../nav';
import { saveProfile } from './actions';

const messages: Record<string, string> = {
  soma: 'As percentagens têm de somar exactamente 100.',
  caridade: 'Para deixar a Caridade em 0%, marque a confirmação.',
  erro: 'Não foi possível gravar.',
  ok: 'Percentagens gravadas.',
};

export default async function Profiles({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data } = await (await supabaseServer()).from('allocation_profiles').select('*').order('name');
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Percentagens</h1>
      {m && messages[m] && <p role="status" className="mt-3 rounded bg-white p-3">{messages[m]}</p>}
      {data?.map((p) => (
        <form key={p.id} action={saveProfile} className="mt-4 grid grid-cols-2 gap-3 rounded bg-white p-4">
          <h2 className="col-span-2 font-semibold">{p.name}</h2>
          <input type="hidden" name="id" value={p.id} />
          {[['Pessoal', p.personal_bp], ['Negócio', p.business_bp], ['Poupança', p.savings_bp], ['Caridade', p.charity_bp]].map(([label, bp], i) => (
            <label key={label}>{label} %<input className="field" name={`x${i}`} inputMode="decimal" defaultValue={Number(bp) / 100} /></label>
          ))}
          <label className="col-span-2"><input type="checkbox" name="nocharity" /> Confirmo Caridade a 0%</label>
          <button className="btn col-span-2 border border-navy">Gravar</button>
        </form>
      ))}
      <Nav />
    </main>
  );
}
