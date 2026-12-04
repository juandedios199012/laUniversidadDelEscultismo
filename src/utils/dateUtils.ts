/**
 * =================================================================
 * UTILIDADES DE FECHAS (zona horaria local, Perú UTC-5)
 * =================================================================
 * PROBLEMA:
 * - La BD guarda fechas sin hora: "2026-01-10" (columnas DATE).
 * - new Date("2026-01-10") la interpreta como medianoche UTC.
 * - En Perú (UTC-5) eso es el 9 a las 19:00 → se muestra UN DÍA MENOS.
 * - Y new Date().toISOString() da la fecha UTC: desde las 19:00 de Perú
 *   ya es "mañana" → un input de fecha propone el día siguiente.
 *
 * SOLUCIÓN (usar SIEMPRE estas funciones, nunca toISOString para fechas):
 * - getFechaActual()           → "hoy" local para inputs type="date"
 * - aFechaISO(date)            → Date → "YYYY-MM-DD" en hora local
 * - parseLocalDate("YYYY-MM-DD")→ Date a medianoche LOCAL
 * - formatearFecha(valor, opc) → texto para mostrar; acepta DATE ("2026-01-10")
 *                                y timestamps con zona ("2026-01-10T15:00:00Z")
 * =================================================================
 */

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formatea "YYYY-MM-DD" como "DD/MM/YYYY" sin convertir a Date.
 * @example formatFechaLocal("2026-01-10") // "10/01/2026"
 */
export function formatFechaLocal(fechaString: string): string {
  if (!fechaString) return '';
  return fechaString.slice(0, 10).split('-').reverse().join('/');
}

/**
 * "YYYY-MM-DD" (o el inicio de un timestamp) → Date a medianoche LOCAL.
 * @example parseLocalDate("2026-01-10") // 10 de enero, 00:00 hora de Perú
 */
export function parseLocalDate(fechaString: string): Date {
  const [year, month, day] = fechaString.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day); // month es 0-indexed
}

/** Date → "YYYY-MM-DD" usando la fecha LOCAL (no UTC). */
export function aFechaISO(fecha: Date): string {
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mm}-${dd}`;
}

/** Fecha actual LOCAL en formato "YYYY-MM-DD" (para inputs type="date"). */
export function getFechaActual(): string {
  return aFechaISO(new Date());
}

/**
 * Convierte un valor de la BD a Date sin correr el día:
 * - "YYYY-MM-DD" (DATE)          → medianoche local
 * - timestamp con hora/zona      → se respeta su zona (new Date)
 */
export function aFechaLocal(valor: string | Date): Date {
  if (valor instanceof Date) return valor;
  return SOLO_FECHA.test(valor) ? parseLocalDate(valor) : new Date(valor);
}

/**
 * Texto de una fecha para mostrar (es-PE). Vacío si no hay fecha.
 * @example formatearFecha("2026-01-10") // "10/1/2026"
 * @example formatearFecha("2026-01-10", { day: '2-digit', month: 'short' }) // "10 ene"
 */
export function formatearFecha(
  valor: string | Date | null | undefined,
  opciones?: Intl.DateTimeFormatOptions,
): string {
  if (!valor) return '';
  const fecha = aFechaLocal(valor);
  return Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleDateString('es-PE', opciones);
}
