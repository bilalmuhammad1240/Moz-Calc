'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeftRight, ChartColumn, House, Menu, Wallet } from 'lucide-react';

const items = [['/', 'Início', House], ['/movimentos', 'Movimentos', ArrowLeftRight], ['/fundos', 'Fundos', Wallet], ['/relatorios', 'Análise', ChartColumn], ['/mais', 'Mais', Menu]] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-white pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] text-xs font-semibold">
      {items.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}
          className={`flex flex-col items-center gap-1 ${path === href ? 'text-emerald' : ''}`}><Icon size={22} />{label}</Link>
      ))}
    </nav>
  );
}
