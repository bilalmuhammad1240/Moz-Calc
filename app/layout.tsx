import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'Mizan Finance' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="pt-MZ"><body>{children}</body></html>;
}
