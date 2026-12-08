/**
 * Formas de COBRO de una modalidad de obtención (migraciones 198, 201 y 205).
 *
 * Las modalidades (Compra, Alquiler, Préstamo…) son un catálogo configurable
 * en la BD (modalidadesService). Lo que queda en el código es su
 * comportamiento, una lista CERRADA de estrategias de cálculo: cada
 * modalidad elige una. Mismo cálculo que la BD.
 *
 * SIN_COSTO y APORTE no mueven dinero. La diferencia es contable:
 *   SIN_COSTO  bien propio (inventario del grupo): no se valoriza.
 *   APORTE     aporte en especie de terceros (donación, préstamo): se
 *              valoriza a precio de referencia en el COSTO REAL.
 */
export type FormaCobro = 'POR_UNIDAD' | 'POR_DIA' | 'SIN_COSTO' | 'APORTE';

export const FORMAS_COBRO: { value: FormaCobro; label: string; ayuda: string }[] = [
  { value: 'POR_UNIDAD', label: 'Por unidad', ayuda: 'cantidad × precio' },
  { value: 'POR_DIA', label: 'Por día', ayuda: 'cantidad × precio × días (solo Alquiler)' },
  { value: 'SIN_COSTO', label: 'Sin costo (propio)', ayuda: 'bien del grupo, no suma al presupuesto' },
  { value: 'APORTE', label: 'Aporte de terceros', ayuda: 'donado o prestado: no sale dinero, se valoriza en el costo real' },
];

/** ¿No sale dinero? (propio o aporte de terceros) */
const sinDesembolso = (cobro: FormaCobro | undefined): boolean => cobro === 'SIN_COSTO' || cobro === 'APORTE';

/** ¿Hay que pedir precio? */
export const requierePrecio = (cobro: FormaCobro | undefined): boolean => !sinDesembolso(cobro);

/** ¿Hay que pedir días? */
export const cobraPorDia = (cobro: FormaCobro | undefined): boolean => cobro === 'POR_DIA';

/** Costo de un ítem según su forma de cobro. */
export function costoItem(cobro: FormaCobro | undefined, cantidad: number, precio: number, dias = 1): number {
  switch (cobro) {
    case 'SIN_COSTO':
    case 'APORTE':
      return 0;
    case 'POR_DIA':
      return (cantidad || 0) * (precio || 0) * Math.max(dias || 1, 1);
    default:
      return (cantidad || 0) * (precio || 0);
  }
}
