import Link from 'next/link';
export function Nav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 flex justify-center gap-16 border-t border-line bg-white p-4 font-semibold">
      <Link href="/">Início</Link><Link href="/contas">Contas</Link>
    </nav>
  );
}
