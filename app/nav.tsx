import Link from 'next/link';
export function Nav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-white p-4 text-sm font-semibold">
      <Link href="/">Início</Link><Link href="/receber">Receber</Link><Link href="/registar">Registar</Link>
      <Link href="/movimentos">Histórico</Link><Link href="/contas">Contas</Link>
    </nav>
  );
}
