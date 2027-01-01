import Link from 'next/link';
export function Tabs({ active, items }: { active: string; items: [string, string, string][] }) {
  return (
    <div className="-mx-4 -mt-4 mb-4 flex gap-1 overflow-x-auto bg-navy px-3 pb-3 text-sm text-white">
      {items.map(([key, label, href]) => (
        <Link key={key} href={href} className={`flex-1 rounded-lg px-2 py-2 text-center ${key === active ? 'bg-emerald font-semibold' : ''}`}>{label}</Link>
      ))}
    </div>
  );
}
export const txTabs: [string, string, string][] = [['in', 'Receita', '/receber'], ['out', 'Despesa', '/registar?t=expense'], ['move', 'Transferência', '/registar?t=account_transfer']];
