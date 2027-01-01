import Link from 'next/link';
import { signOut } from '../login/actions';
import { Nav } from '../nav';

const links = [['/contas', 'Contas'], ['/negocios', 'Negócios'], ['/planos', 'Orçamentos e poupança'], ['/caridade', 'Caridade'], ['/extracto', 'Extractos'], ['/perfis', 'Percentagens'], ['/simulador', 'Simulador'], ['/offline', 'Registar sem internet']];

export default function More() {
  return (
    <main className="mx-auto max-w-lg p-4 pb-24">
      <h1 className="text-xl font-semibold">Mais</h1>
      <ul className="divide-y divide-line bg-white">{links.map(([href, label]) => <li key={href}><Link className="block p-4" href={href}>{label}</Link></li>)}</ul>
      <form action={signOut}><button className="btn mt-4 w-full border border-danger text-danger">Sair</button></form>
      <Nav />
    </main>
  );
}
