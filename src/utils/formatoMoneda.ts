/**
 * Formato único de montos en soles para las pantallas (antes había una
 * copia de esta función en 12 componentes).
 * Las plantillas PDF oficiales (anexos) mantienen su propio formato "S/.".
 *
 * @example formatMonto(1234.5) // "S/ 1,234.50"
 */
const FORMATO_PEN = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

export const formatMonto = (monto: number | null | undefined): string => FORMATO_PEN.format(Number(monto) || 0);
