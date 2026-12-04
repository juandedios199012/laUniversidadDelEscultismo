/**
 * Catálogo único de gasto de Aire Libre (migración 197), en dos niveles:
 *
 *   Rubro (Transporte, Alimentación, Logística…)
 *     └ Categoría de ítem (Carpas, Cocina, Papelería…) — pertenece a un rubro
 *
 * Usan los rubros: el costo por participante, las compras, el dashboard de
 * presupuesto y el reporte financiero. Las categorías de ítem las usan
 * Logística y Materiales; el rubro de cada ítem se deduce de su categoría.
 *
 * Cada registro guarda el CÓDIGO (estable). La descripción es el nombre
 * visible y se puede cambiar sin afectar los datos guardados.
 */
import { supabase } from '@/lib/supabase';

export interface Rubro {
  id: string;
  /** Clave estable (p. ej. TRANSPORTE). No cambia al renombrar. */
  codigo: string;
  descripcion: string;
  icono: string | null;
  activo: boolean;
  orden?: number;
  /** Registros que lo usan (costos, compras y categorías). */
  total_uso?: number;
}

/** Dónde se usa una categoría de ítem. */
export type AmbitoCategoria = 'LOGISTICA' | 'MATERIAL';

export interface CategoriaItem {
  id: string;
  ambito: AmbitoCategoria;
  codigo: string;
  descripcion: string;
  icono: string | null;
  activo: boolean;
  rubro_id: string;
  rubro_nombre?: string;
  total_uso?: number;
}

export interface ResultadoCatalogo {
  success: boolean;
  message?: string;
  error?: string;
}

async function llamar<T>(fn: string, params: Record<string, unknown>, mensajeFallo: string): Promise<T & ResultadoCatalogo> {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    console.error(`[${fn}]`, error.code);
    throw new Error(mensajeFallo);
  }
  return data as T & ResultadoCatalogo;
}

async function listarConExito<T>(fn: string, params: Record<string, unknown>, clave: string, mensaje: string): Promise<T[]> {
  const r = await llamar<Record<string, T[]>>(fn, params, mensaje);
  if (!r?.success) throw new Error(r?.error || mensaje);
  return r[clave] ?? [];
}

export const RubrosService = {
  listar(soloActivos = false): Promise<Rubro[]> {
    return listarConExito<Rubro>('api_listar_rubros', { p_solo_activos: soloActivos }, 'rubros', 'No se pudieron cargar los rubros');
  },

  /** Crea (id null) o edita. icono: null = conservar, '' = quitar. */
  guardar(d: { id?: string | null; descripcion: string; icono?: string | null; activo: boolean }): Promise<ResultadoCatalogo> {
    return llamar(
      'api_upsert_rubro',
      { p_id: d.id ?? null, p_descripcion: d.descripcion, p_icono: d.icono ?? '', p_activo: d.activo },
      'No se pudo guardar el rubro',
    );
  },

  /** Elimina el rubro; si está en uso (o lo usa el sistema), lo desactiva. */
  eliminar(id: string): Promise<ResultadoCatalogo> {
    return llamar('api_eliminar_rubro', { p_id: id }, 'No se pudo eliminar el rubro');
  },
};

export const CategoriasItemService = {
  listar(ambito: AmbitoCategoria, soloActivas = false): Promise<CategoriaItem[]> {
    return listarConExito<CategoriaItem>(
      'api_listar_categorias_item',
      { p_ambito: ambito, p_solo_activas: soloActivas },
      'categorias',
      'No se pudieron cargar las categorías',
    );
  },

  guardar(
    ambito: AmbitoCategoria,
    d: { id?: string | null; descripcion: string; icono?: string | null; activo: boolean; grupo_id?: string | null },
  ): Promise<ResultadoCatalogo> {
    return llamar(
      'api_upsert_categoria_item',
      {
        p_id: d.id ?? null,
        p_ambito: ambito,
        p_descripcion: d.descripcion,
        p_icono: d.icono ?? '',
        p_rubro_id: d.grupo_id ?? null,
        p_activo: d.activo,
      },
      'No se pudo guardar la categoría',
    );
  },

  eliminar(id: string): Promise<ResultadoCatalogo> {
    return llamar('api_eliminar_categoria_item', { p_id: id }, 'No se pudo eliminar la categoría');
  },
};

// ---------------------------------------------------------------------------
// Utilidades de presentación (compartidas por todas las pantallas)
// ---------------------------------------------------------------------------
type ConCodigo = { codigo: string; descripcion: string; icono: string | null };

/** "TRANSPORTE" → "🚌 Transporte"; si no está en el catálogo, el código tal cual. */
export function etiquetaCatalogo(catalogo: readonly ConCodigo[], codigo: string | null | undefined, conIcono = false): string {
  if (!codigo) return '';
  const c = catalogo.find((x) => x.codigo === codigo.trim().toUpperCase());
  if (!c) return codigo;
  return conIcono && c.icono ? `${c.icono} ${c.descripcion}` : c.descripcion;
}

/**
 * Opciones de un combo: las activas + la que el registro YA tiene aunque esté
 * inactiva (editar un registro antiguo nunca pierde ni rechaza su valor).
 */
export function opcionesConActual<T extends { activo: boolean }>(
  catalogo: readonly T[],
  esActual: (item: T) => boolean,
): T[] {
  return catalogo.filter((c) => c.activo || esActual(c));
}
