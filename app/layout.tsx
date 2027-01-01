import './globals.css';
import type { ReactNode } from 'react';

import { Register } from './register';

export const metadata = { title: 'Mizan Finance', manifest: '/manifest.webmanifest' };
export const viewport = { themeColor: '#07152b' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="pt-MZ"><body>{children}<Register /></body></html>;
}
