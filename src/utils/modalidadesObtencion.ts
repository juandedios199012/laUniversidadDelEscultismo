/**
 * Modalidad de obtención de un ítem: ¿cómo se consigue? (migración 198)
 *
 * Es una lista CERRADA a propósito: cada modalidad define cómo se calcula
 * su costo y qué campos pide. Por eso vive en el código (no en un catálogo
 * configurable): un valor nuevo sin comportamiento no tendría cómo
 * calcularse. Para agregar una modalidad: declararla aquí (con su forma de
 * cobrar) y en la BD (_modalidad_normalizada / CHECK de 198).
 *
 * Reemplaza a TIPOS_COSTO_LOGISTICA (Logística) y FUENTES_MATERIAL
 * (Materiales), que eran el mismo concepto con dos listas.
 */
export type Modalidad = 'COMPRA' | 'ALQUILER' | 'PRESTAMO' | 'INVENTARIO' | 'DONACION';

/** Cómo cobra cada modalidad (patrón estrategia). */
type FormaDeCobro = 'por_unidad' | 'por_dia' | 'sin_costo';

export interface DefinicionModalidad {
  valor: Modalidad;
  etiqueta: string;
  emoji: string;
  cobro: FormaDeCobro;
  /** Dónde se ofrece. */
  ambitos: readonly ('LOGISTICA' | 'MATERIAL')[];
}

export const MODALIDADES: Record<Modalidad, DefinicionModalidad> = {
  COMPRA:     { valor: 'COMPRA',     etiqueta: 'Compra',                emoji: '🛒', cobro: 'por_unidad', ambitos: ['LOGISTICA', 'MATERIAL'] },
  ALQUILER:   { valor: 'ALQUILER',   etiqueta: 'Alquiler',              emoji: '📅', cobro: 'por_dia',    ambitos: ['LOGISTICA'] },
  PRESTAMO:   { valor: 'PRESTAMO',   etiqueta: 'Préstamo (sin costo)',  emoji: '🤝', cobro: 'sin_costo',  ambitos: ['LOGISTICA', 'MATERIAL'] },
  INVENTARIO: { valor: 'INVENTARIO', etiqueta: 'Propio / Inventario',   emoji: '📦', cobro: 'sin_costo',  ambitos: ['LOGISTICA', 'MATERIAL'] },
  DONACION:   { valor: 'DONACION',   etiqueta: 'Donación (sin costo)',  emoji: '🎁', cobro: 'sin_costo',  ambitos: ['LOGISTICA', 'MATERIAL'] },
};

/** Opciones de modalidad para Logística o Materiales. */
export const modalidadesPara = (ambito: 'LOGISTICA' | 'MATERIAL'): DefinicionModalidad[] =>
  Object.values(MODALIDADES).filter((m) => m.ambitos.includes(ambito));

/** Valores antiguos → actuales (igual que _modalidad_normalizada en la BD). */
export function normalizarModalidad(valor: string | null | undefined): Modalidad {
  const v = (valor ?? '').trim().toUpperCase();
  if (v === 'PROPIO') return 'INVENTARIO';
  if (v === 'PRESTAMO_PADRES' || v === 'PRESTAMO_INST') return 'PRESTAMO';
  return (v in MODALIDADES ? v : 'COMPRA') as Modalidad;
}

export const definicionModalidad = (valor: string | null | undefined): DefinicionModalidad =>
  MODALIDADES[normalizarModalidad(valor)];

/** ¿Hay que pedir precio? (Compra y Alquiler) */
export const requierePrecio = (valor: string | null | undefined): boolean =>
  definicionModalidad(valor).cobro !== 'sin_costo';

/** ¿Hay que pedir días? (solo Alquiler) */
export const cobraPorDia = (valor: string | null | undefined): boolean => definicionModalidad(valor).cobro === 'por_dia';

/** Costo del ítem según su modalidad (mismo cálculo que la BD). */
export function costoItem(valor: string | null | undefined, cantidad: number, precio: number, dias = 1): number {
  switch (definicionModalidad(valor).cobro) {
    case 'sin_costo':
      return 0;
    case 'por_dia':
      return (cantidad || 0) * (precio || 0) * Math.max(dias || 1, 1);
    default:
      return (cantidad || 0) * (precio || 0);
  }
}
