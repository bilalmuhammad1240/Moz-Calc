export type Item = { key: string; user: string; amount: string; account: string; fund: string; text: string; date: string; error?: string };

/** 200 remove da fila; 422 marca como recusado; qualquer outra resposta mantém para nova tentativa. */
export function settle(queue: Item[], key: string, status: number, error = ''): Item[] {
  if (status === 200) return queue.filter((i) => i.key !== key);
  if (status === 422) return queue.map((i) => (i.key === key ? { ...i, error } : i));
  return queue;
}
