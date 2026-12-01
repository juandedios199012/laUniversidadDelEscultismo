/**
 * Sub campos de una actividad al aire libre: modo de uso, sub campo de
 * cada juego y ranking por sub campo.
 *
 * Modos:
 *  - PATRULLAS: cada patrulla pertenece a un sub campo (campamentos).
 *  - JUEGOS:    cada juego pertenece a un sub campo; todas las patrullas
 *               recorren todos los sub campos (juego amplio).
 * El sub campo de cada puntaje lo deduce la BD según el modo.
 */
import { supabase } from '@/lib/supabase';

export type ModoSubcampos = 'PATRULLAS' | 'JUEGOS';

/**
 * Forma de puntuar los juegos de una actividad:
 *  - MANUAL:     se escriben los puntos de cada patrulla.
 *  - POR_PUESTO: se marcan puestos y cada puesto da los puntos configurados
 *                en `puntosPorPuesto` (p. ej. [1, 0, 0, 0] o [100, 75, 50, 25]).
 */
export type ModoPuntaje = 'MANUAL' | 'POR_PUESTO';

/** Máximo de puestos configurables por juego. */
export const MAX_PUESTOS = 4;

export interface SubcampoBasico {
  id: string;
  nombre: string;
  icono: string | null;
  color: string | null;
}

export interface ConfigSubcampos {
  modo: ModoSubcampos;
  modoPuntaje: ModoPuntaje;
  /** Puntos de cada puesto (índice 0 = 1°). null = sin configurar. */
  puntosPorPuesto: number[] | null;
  subcampos: SubcampoBasico[];
  /** bloque (juego) → sub campo */
  subcampoDeJuego: Map<string, string>;
}

export interface RankingPatrullaSubcampo {
  patrulla_id: string;
  patrulla_nombre: string;
  grupo_nombre: string | null;
  patrulla_color: string;
  patrulla_icono: string;
  puntaje: number;
}

export interface RankingSubcampo {
  subcampo_id: string;
  subcampo_nombre: string;
  subcampo_color: string;
  subcampo_icono: string;
  puntaje_total: number;
  cantidad_juegos: number;
  cantidad_patrullas: number;
  ranking: RankingPatrullaSubcampo[];
}

/** Llama a una RPC con respuesta { success, error } y lanza un error legible. */
async function rpc<T>(fn: string, params: Record<string, unknown>, mensajeFallo: string): Promise<T> {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    console.error(`[${fn}]`, error.code);
    throw new Error(mensajeFallo);
  }
  if (!data?.success) throw new Error(data?.error || mensajeFallo);
  return data as T;
}

export const SubcamposService = {
  async obtenerConfig(actividadId: string): Promise<ConfigSubcampos> {
    const r = await rpc<{
      modo: ModoSubcampos;
      modo_puntaje: ModoPuntaje;
      puntos_por_puesto: number[] | null;
      subcampos: SubcampoBasico[];
      asignaciones: { bloque_id: string; subcampo_id: string }[];
    }>(
      'api_obtener_config_subcampos',
      { p_actividad_id: actividadId },
      'No se pudo cargar la configuración de sub campos',
    );
    return {
      modo: r.modo ?? 'PATRULLAS',
      modoPuntaje: r.modo_puntaje ?? 'MANUAL',
      puntosPorPuesto: r.puntos_por_puesto ?? null,
      subcampos: r.subcampos ?? [],
      subcampoDeJuego: new Map((r.asignaciones ?? []).map((a) => [a.bloque_id, a.subcampo_id])),
    };
  },

  /** Cambia la forma de puntuar; con POR_PUESTO puede enviar los puntos de cada puesto. */
  async configurarPuntaje(actividadId: string, modo: ModoPuntaje, puntosPorPuesto?: number[]): Promise<void> {
    await rpc(
      'api_configurar_puntaje',
      { p_actividad_id: actividadId, p_modo: modo, p_puntos_por_puesto: puntosPorPuesto ?? null },
      'No se pudo guardar la forma de puntuar',
    );
  },

  async cambiarModo(actividadId: string, modo: ModoSubcampos): Promise<void> {
    await rpc('api_cambiar_modo_subcampos', { p_actividad_id: actividadId, p_modo: modo }, 'No se pudo cambiar el modo');
  },

  /** Asigna (o quita, con null) el sub campo de un juego. Devuelve el anterior. */
  async asignarSubcampoJuego(bloqueId: string, subcampoId: string | null): Promise<string | null> {
    const r = await rpc<{ subcampo_origen: string | null }>(
      'api_asignar_subcampo_bloque',
      { p_bloque_id: bloqueId, p_subcampo_id: subcampoId },
      'No se pudo asignar el sub campo',
    );
    return r.subcampo_origen ?? null;
  },

  /** Todos los sub campos con su total y el ranking de patrullas de cada uno. */
  async ranking(actividadId: string): Promise<RankingSubcampo[]> {
    const r = await rpc<{ data: RankingSubcampo[] }>(
      'api_ranking_por_subcampo',
      { p_actividad_id: actividadId },
      'No se pudo cargar el ranking por sub campo',
    );
    return r.data ?? [];
  },
};
