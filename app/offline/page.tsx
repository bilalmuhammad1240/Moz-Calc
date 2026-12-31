'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { settle, type Item } from '../../lib/queue';

type Ref = { user: string; accounts: { id: string; name: string }[]; funds: { id: string; name: string }[] };
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } };
const json = (r: Response) => !r.redirected && r.headers.get('content-type')?.includes('json');

export default function Offline() {
  const [ref, setRef] = useState<Ref | null>(null);
  const [queue, setQueue] = useState<Item[]>([]);
  const busy = useRef(false);
  const save = (q: Item[]) => { localStorage.setItem('mizan-queue', JSON.stringify(q)); setQueue(q); };

  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await fetch('/api/sync');
      if (!r.ok || !json(r)) return;
      const fresh: Ref = await r.json();
      localStorage.setItem('mizan-ref', JSON.stringify(fresh));
      setRef(fresh);
      for (const item of read<Item[]>('mizan-queue', [])) {
        if (item.user !== fresh.user || item.error) continue;
        const res = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item) });
        if (!json(res)) return;
        const body = await res.json();
        save(settle(read<Item[]>('mizan-queue', []), item.key, res.status, body.error));
      }
    } catch { /* sem rede: a fila mantém-se */ } finally { busy.current = false; }
  }, []);

  useEffect(() => {
    setRef(read<Ref | null>('mizan-ref', null));
    setQueue(read<Item[]>('mizan-queue', []));
    sync();
    window.addEventListener('online', sync);
    return () => window.removeEventListener('online', sync);
  }, [sync]);

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ref) return;
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Maputo' }).format(new Date());
    save([...read<Item[]>('mizan-queue', []), { key: crypto.randomUUID(), user: ref.user, amount: f.amount, account: f.account, fund: f.fund, text: f.text, date }]);
    form.reset();
    sync();
  }

  return (
    <main className="mx-auto max-w-lg p-4">
      <a className="underline" href="/">Voltar ao início</a>
      <h1 className="mt-3 text-xl font-semibold">Despesa sem internet</h1>
      <p>Fica pendente neste telemóvel e só conta depois de sincronizar.</p>
      {!ref ? <p role="alert" className="mt-3 text-danger">Abra esta página uma vez com internet e sessão iniciada.</p> : (
        <form onSubmit={add} className="mt-3 grid gap-3">
          <label>Valor (MT)<input className="field" name="amount" inputMode="decimal" pattern="[0-9 ]+([.,][0-9]{1,2})?" required /></label>
          <label>Conta<select className="field" name="account">{ref.accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>Fundo<select className="field" name="fund">{ref.funds?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>Descrição<input className="field" name="text" maxLength={120} required /></label>
          <button className="btn bg-emerald text-white">Guardar</button>
        </form>
      )}
      <h2 className="mt-6 font-semibold">Pendentes: {queue.length}</h2>
      <ul className="mt-2 rounded bg-white">
        {queue.map((i) => (
          <li key={i.key} className="p-4">{i.text}: {i.amount} MT
            {i.error && <span className="block text-danger">Recusado: {i.error}
              <button className="ml-3 underline" onClick={() => save(queue.filter((x) => x.key !== i.key))}>Remover</button></span>}
          </li>
        ))}
      </ul>
    </main>
  );
}
