import type { Line } from './report';

/** Extracto de dinheiro de uma conta e/ou fundo, com saldo anterior e saldo corrente. */
export function statement(lines: Line[], account: string, fund: string, from: string) {
  const mine = lines
    .filter((l) => l.kind === 'cash' && (!account || l.account === account) && (!fund || l.fund === fund))
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || a.id - b.id);
  let balance = 0n;
  const rows: (Line & { balance: bigint })[] = [];
  let opening = 0n;
  for (const l of mine) {
    balance += BigInt(l.amount_minor);
    if (l.occurred_on < from) opening = balance;
    else rows.push({ ...l, balance });
  }
  return { opening, closing: balance, rows };
}
