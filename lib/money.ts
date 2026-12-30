/** Valores em centavos (bigint). Nunca usar number para dinheiro. */
export function parseMT(input: string): bigint {
  const s = input.trim().replace(/[\s\u00a0]/g, '');
  const m = /^(\d{1,13})(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m) throw new Error('Valor inválido. Exemplo: 1 250,50');
  return BigInt(m[1]) * 100n + BigInt((m[2] ?? '').padEnd(2, '0'));
}
export function formatMT(minor: bigint): string {
  const a = minor < 0n ? -minor : minor;
  const units = (a / 100n).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return `${minor < 0n ? '-' : ''}${units},${(a % 100n).toString().padStart(2, '0')}\u00a0MT`;
}
