/**
 * Catálogo de modalidades de obtención de ítems (migración 201):
 * ¿cómo se consigue? Compra, Alquiler, Préstamo, Inventario, Donación…
 * Configurable en Configuración > Modalidades. Cada modalidad elige su
 * forma de cobro (utils/modalidadesObtencion.ts) y dónde se usa.
 */
import { supabase } from '@/lib/supabase';
import type { FormaCobro } from '@/utils/modalidadesObtencion';
import type { ResultadoCatalogo } from './rubrosService';

export interface Modalidad {
  id: string;
  /** Clave estable que guarda cada ítem (p. ej. COMPRA). */
  codigo: string;
  descripcion: string;
  icono: string | null;
  cobro: FormaCobro;
  en_logistica: boolean;
  en_materiales: boolean;
  activo: boolean;
  total_uso?: number;
}

export type AmbitoModalidad = 'LOGISTICA' | 'MATERIAL';

export const ModalidadesService = {
  async listar(ambito?: AmbitoModalidad, soloActivas = false): Promise<Modalidad[]> {
    const { data, error } = await supabase.rpc('api_listar_modalidades', {
      p_ambito: ambito ?? null,
      p_solo_activas: soloActivas,
    });
    if (error || !data?.success) throw new Error(data?.error || 'No se pudieron cargar las modalidades');
    return data.modalidades ?? [];
  },

  async guardar(d: {
    id?: string | null; descripcion: string; icono?: string | null; cobro: FormaCobro;
    en_logistica: boolean; en_materiales: boolean; activo: boolean;
  }): Promise<ResultadoCatalogo> {
    const { data, error } = await supabase.rpc('api_upsert_modalidad', {
      p_id: d.id ?? null, p_descripcion: d.descripcion, p_icono: d.icono ?? '', p_cobro: d.cobro,
      p_en_logistica: d.en_logistica, p_en_materiales: d.en_materiales, p_activo: d.activo,
    });
    if (error) throw new Error('No se pudo guardar la modalidad');
    return data;
  },

  async eliminar(id: string): Promise<ResultadoCatalogo> {
    const { data, error } = await supabase.rpc('api_eliminar_modalidad', { p_id: id });
    if (error) throw new Error('No se pudo eliminar la modalidad');
    return data;
  },
};

/** Modalidad de un código (o undefined si no está en el catálogo cargado). */
export const modalidadDe = (catalogo: readonly Modalidad[], codigo: string | null | undefined) =>
  catalogo.find((m) => m.codigo === codigo);
