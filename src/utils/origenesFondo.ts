/**
 * Orígenes del capital de una actividad (migración 199).
 *
 * Lista CERRADA a propósito: cada origen define cómo se guarda en el libro
 * de Finanzas y si se devuelve. Un origen nuevo necesita su regla en la BD
 * (api_registrar_fondo_actividad), por eso no es un catálogo configurable.
 */
import { CATEGORIAS_INGRESO, type CategoriaFinanzas } from '@/services/finanzasService';

export type OrigenFondo = 'ADELANTO_TESORERIA' | 'PRESTAMO' | 'DONACION' | 'OTROS';

export interface DefinicionOrigenFondo {
  valor: OrigenFondo;
  etiqueta: string;
  emoji: string;
  descripcion: string;
  /** Se devuelve (préstamo o adelanto): aparece en "Por devolver". */
  devolvible: boolean;
  /** Hay que indicar quién presta. */
  pidePrestamista: boolean;
}

export const ORIGENES_FONDO: Record<OrigenFondo, DefinicionOrigenFondo> = {
  ADELANTO_TESORERIA: {
    valor: 'ADELANTO_TESORERIA',
    etiqueta: 'Adelanto de tesorería',
    emoji: '🏦',
    descripcion: 'El grupo adelanta dinero; se devuelve con las cuotas que entren después.',
    devolvible: true,
    pidePrestamista: false,
  },
  PRESTAMO: {
    valor: 'PRESTAMO',
    etiqueta: 'Préstamo',
    emoji: '🤝',
    descripcion: 'Un dirigente, padre o externo presta dinero; se le devuelve.',
    devolvible: true,
    pidePrestamista: true,
  },
  DONACION: {
    valor: 'DONACION',
    etiqueta: 'Donación / patrocinio',
    emoji: '🎁',
    descripcion: 'Dinero que no se devuelve.',
    devolvible: false,
    pidePrestamista: false,
  },
  OTROS: {
    valor: 'OTROS',
    etiqueta: 'Otros ingresos',
    emoji: '💰',
    descripcion: 'Rifa, venta de productos u otro ingreso propio.',
    devolvible: false,
    pidePrestamista: false,
  },
};

export const LISTA_ORIGENES_FONDO = Object.values(ORIGENES_FONDO);

/** Subcategorías de "Otros ingresos" (las mismas de Finanzas, sin duplicarlas). */
export const CATEGORIAS_OTROS_INGRESOS = CATEGORIAS_INGRESO.filter((c) =>
  (['VENTA_PRODUCTOS', 'RIFAS', 'OTROS_INGRESOS'] as CategoriaFinanzas[]).includes(c.value),
);
