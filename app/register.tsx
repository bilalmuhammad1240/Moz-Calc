'use client';
import { useEffect } from 'react';
export function Register() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((r) => navigator.onLine && r.active?.postMessage('refresh'))
      .catch(() => {});
  }, []);
  return null;
}
