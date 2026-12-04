/**
 * Formas de COBRO de una modalidad de obtención (migraciones 198 y 201).
 *
 * Las modalidades (Compra, Alquiler, Préstamo…) son un catálogo configurable
 * en la BD (modalidadesService). Lo que queda en el código es su
 * comportamiento, una lista CERRADA de estrategias de cálculo: cada
 * modalidad elige una. Mismo cálculo que la BD.
 */
export type FormaCobro = 'POR_UNIDAD' | 'POR_DIA' | 'SIN_COSTO';

export const FORMAS_COBRO: { value: FormaCobro; label: string; ayuda: string }[] = [
  { value: 'POR_UNIDAD', label: 'Por unidad', ayuda: 'cantidad × precio' },
  { value: 'POR_DIA', label: 'Por día', ayuda: 'cantidad × precio × días (solo Alquiler)' },
  { value: 'SIN_COSTO', label: 'Sin costo', ayuda: 'no suma al presupuesto' },
];

/** ¿Hay que pedir precio? */
export const requierePrecio = (cobro: FormaCobro | undefined): boolean => cobro !== 'SIN_COSTO';

/** ¿Hay que pedir días? */
export const cobraPorDia = (cobro: FormaCobro | undefined): boolean => cobro === 'POR_DIA';

/** Costo de un ítem según su forma de cobro. */
export function costoItem(cobro: FormaCobro | undefined, cantidad: number, precio: number, dias = 1): number {
  switch (cobro) {
    case 'SIN_COSTO':
      return 0;
    case 'POR_DIA':
      return (cantidad || 0) * (precio || 0) * Math.max(dias || 1, 1);
    default:
      return (cantidad || 0) * (precio || 0);
  }
}
