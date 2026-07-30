/**
 * Gera um slug legível a partir de um texto (minúsculas, sem acento, só [a-z0-9-]).
 * Espelha a função `slugify` do Postgres (migration 0038) — usada no mock e como
 * fallback no cliente.
 */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove marcas diacríticas combinantes (acentos)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
