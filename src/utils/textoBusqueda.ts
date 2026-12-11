/** Minúsculas y sin tildes, para buscar sin importar cómo se escribió. */
export const normalizarBusqueda = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * ¿Coinciden todas las palabras de la búsqueda con alguno de los textos?
 * "perez lima" encuentra a "Juan Pérez · Lima 12" (orden libre, sin tildes).
 */
export const coincideBusqueda = (busqueda: string, ...textos: (string | null | undefined)[]): boolean => {
  const palabras = normalizarBusqueda(busqueda).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizarBusqueda(textos.filter(Boolean).join(' '));
  return palabras.every((p) => texto.includes(p));
};
