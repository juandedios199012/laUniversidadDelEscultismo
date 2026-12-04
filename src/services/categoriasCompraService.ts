/**
 * Catálogo de categorías de compra de Aire Libre (migración 197).
 * Se administra en Configuración > Categorías de Compra y se usa en la
 * pestaña Compras y en el reporte financiero.
 *
 * Cada compra guarda el CÓDIGO de su categoría (estable); la descripción
 * es el nombre visible y puede cambiar sin afectar compras anteriores.
 */
import { supabase } from '@/lib/supabase';

export interface CategoriaCompra {
  id: string;
  /** Clave estable que se guarda en cada compra (p. ej. TRANSPORTE). */
  codigo: string;
  descripcion: string;
  icono: string | null;
  activo: boolean;
  /** Compras registradas con esta categoría. */
  total_uso?: number;
}

export interface ResultadoCatalogo {
  success: boolean;
  message?: string;
  error?: string;
}

async function llamar<T>(fn: string, params: Record<string, unknown>, mensajeFallo: string) {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    console.error(`[${fn}]`, error.code);
    throw new Error(mensajeFallo);
  }
  return data as T & ResultadoCatalogo;
}

export const CategoriasCompraService = {
  async listar(soloActivas = false): Promise<CategoriaCompra[]> {
    const r = await llamar<{ categorias: CategoriaCompra[] }>(
      'api_listar_categorias_compra',
      { p_solo_activas: soloActivas },
      'No se pudieron cargar las categorías de compra',
    );
    if (!r?.success) throw new Error(r?.error || 'No se pudieron cargar las categorías de compra');
    return r.categorias ?? [];
  },

  /** Crea (id null) o edita una categoría. */
  async guardar(datos: { id?: string | null; descripcion: string; icono?: string | null; activo: boolean }): Promise<ResultadoCatalogo> {
    return llamar(
      'api_upsert_categoria_compra',
      { p_id: datos.id ?? null, p_descripcion: datos.descripcion, p_icono: datos.icono ?? null, p_activo: datos.activo },
      'No se pudo guardar la categoría',
    );
  },

  /** Elimina la categoría; si tiene compras, la desactiva. */
  async eliminar(id: string): Promise<ResultadoCatalogo> {
    return llamar('api_eliminar_categoria_compra', { p_id: id }, 'No se pudo eliminar la categoría');
  },
};

/** Nombre visible de un código ("TRANSPORTE" → "🚌 Transporte"); si no está, el código tal cual. */
export function etiquetaCategoriaCompra(
  categorias: readonly CategoriaCompra[],
  codigo: string | null | undefined,
  conIcono = false,
): string {
  if (!codigo) return '';
  const c = categorias.find((x) => x.codigo === codigo.trim().toUpperCase());
  if (!c) return codigo;
  return conIcono && c.icono ? `${c.icono} ${c.descripcion}` : c.descripcion;
}
