/** O servidor manda um objeto solto quando a lista tem um item só, e nada quando está vazia. */
export function asList<T = Record<string, unknown>>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  return value && typeof value === 'object' ? [value as T] : [];
}
