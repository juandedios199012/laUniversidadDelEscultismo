/**
 * Reglas puras de puntaje, compartidas por Aire Libre, Programa Semanal y
 * la app móvil. Sin React ni Supabase: fáciles de probar y de reutilizar.
 *
 * La BD es la fuente de verdad (calcula y valida los puntos); estas
 * funciones son el espejo en el cliente para validar y previsualizar.
 * Si cambias un límite aquí, cámbialo también en la BD
 * (_puntos_por_puesto_validos en 193 y las RPCs de 194).
 */

/**
 * Forma de puntuar los juegos:
 *  - MANUAL:     se escriben los puntos de cada patrulla.
 *  - POR_PUESTO: se marcan puestos y cada puesto da los puntos configurados.
 */
export type ModoPuntaje = 'MANUAL' | 'POR_PUESTO';

/** Máximo de puestos configurables por juego. */
export const MAX_PUESTOS = 4;

/** Rango válido de un puntaje (manual o de un puesto). */
export const PUNTAJE_MIN = 0;
export const PUNTAJE_MAX = 1000;

const esPuntajeValido = (n: number) => Number.isInteger(n) && n >= PUNTAJE_MIN && n <= PUNTAJE_MAX;

/**
 * Puestos que faltan para que la lista sea consecutiva desde 1°.
 * 1°, 1°, 2° es válido (empate); 1°, 1°, 3° no: falta el 2°.
 */
export function puestosFaltantes(puestos: number[]): number[] {
  const usados = new Set(puestos);
  const max = Math.max(0, ...usados);
  return Array.from({ length: max }, (_, i) => i + 1).filter((n) => !usados.has(n));
}

/** Puntos que da un puesto según la tabla (índice 0 = 1°). Sin puesto = 0. */
export function puntosDePuesto(tabla: readonly number[] | null | undefined, puesto?: number): number {
  return puesto ? tabla?.[puesto - 1] ?? 0 : 0;
}

/**
 * Valida la tabla de puntos por puesto escrita en un formulario.
 * Vacío = ese puesto no se usa. Sin huecos, de mayor a menor, enteros en rango.
 */
export function validarPuntosPorPuesto(valores: string[]): { error?: string; puntos?: number[] } {
  const usados = valores.map((v) => v.trim());
  const ultimo = usados.reduce((idx, v, i) => (v !== '' ? i : idx), -1);
  if (ultimo < 0) return { error: 'Indica al menos los puntos del 1° puesto' };
  const puntos: number[] = [];
  for (let i = 0; i <= ultimo; i++) {
    if (usados[i] === '') return { error: `Falta el ${i + 1}° puesto (no puede haber huecos)` };
    const n = Number(usados[i]);
    if (!esPuntajeValido(n)) {
      return { error: `El ${i + 1}° puesto debe ser un entero entre ${PUNTAJE_MIN} y ${PUNTAJE_MAX}` };
    }
    if (i > 0 && n > puntos[i - 1]) return { error: `El ${i + 1}° puesto no puede dar más puntos que el ${i}°` };
    puntos.push(n);
  }
  return { puntos };
}

/**
 * Lee un puntaje manual escrito por el usuario.
 * Vacío = la patrulla no jugó (null), que NO es lo mismo que 0.
 */
export function leerPuntajeManual(texto: string): { valor: number | null; error?: string } {
  const t = texto.trim();
  if (t === '') return { valor: null };
  const n = Number(t);
  if (!esPuntajeValido(n)) {
    return { valor: null, error: `Debe ser un entero entre ${PUNTAJE_MIN} y ${PUNTAJE_MAX}` };
  }
  return { valor: n };
}
