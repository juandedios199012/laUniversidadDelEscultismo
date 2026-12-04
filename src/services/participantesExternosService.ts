/**
 * Participantes externos de una actividad al aire libre, organizados por
 * Grupo Scout → Patrulla → Integrantes (igual que el Google Form).
 *
 * Toda la lectura/escritura pasa por RPCs SECURITY DEFINER que validan el
 * permiso de Aire Libre en el servidor; las tablas no se tocan directamente.
 */
import { supabase } from '@/lib/supabase';
import type {
  GrupoScoutExternoData,
  ParticipanteExternoData,
  PatrullaExternaData,
} from '@/schemas/participanteExternoSchema';

// ============= TIPOS =============

export interface ParticipanteExterno
  extends Omit<ParticipanteExternoData, 'codigo_asociado' | 'contacto_emergencia' | 'contacto_telefono'> {
  id: string;
  created_at: string;
  /** null = "Sin patrulla" (registrado antes de la migración 177 o patrulla eliminada). */
  patrulla_actividad_id: string | null;
  codigo_asociado: string | null;
  /** Los contactos son null solo en registros creados antes de las migraciones 175/176. */
  contacto_emergencia: string | null;
  contacto_telefono: string | null;
}

export interface PatrullaExterna {
  id: string;
  nombre: string;
  grupo_scout_id: string;
  grupo_nombre: string;
  grupo_numeral: string;
  grupo_region: string;
  grupo_localidad: string;
}

export interface GrupoScoutOpcion {
  id: string;
  nombre: string;
  numeral: string;
  localidad: string;
  region: string;
  es_externo: boolean;
}

/** Un pago registrado para una patrulla externa. */
export interface PagoPatrulla {
  id: string;
  monto: number;
  metodo_pago: string;
  fecha_pago: string;
  comprobante_url: string | null;
  comprobante_nombre: string | null;
  notas: string | null;
}

/** Estado de pago de una patrulla: total = costo de la actividad × integrantes. */
export interface ResumenPagoPatrulla {
  patrulla_id: string;
  nombre: string;
  grupo_nombre: string;
  integrantes: number;
  total: number;
  pagado: number;
  pagos: PagoPatrulla[];
}

export interface PagosExternos {
  costo_por_participante: number;
  patrullas: ResumenPagoPatrulla[];
}

export type EstadoPago = 'PAGADO' | 'PARCIAL' | 'PENDIENTE' | 'SIN_MONTO';

export const estadoPago = (r: Pick<ResumenPagoPatrulla, 'total' | 'pagado'>): EstadoPago =>
  r.total <= 0 ? 'SIN_MONTO' : r.pagado >= r.total ? 'PAGADO' : r.pagado > 0 ? 'PARCIAL' : 'PENDIENTE';

/**
 * Totales de los pagos de patrullas externas. Fuente única para el encabezado
 * de la actividad, la pestaña Reportes y el Reporte Financiero (DRY).
 */
export const totalesPagosExternos = (pagos: PagosExternos | null | undefined) =>
  (pagos?.patrullas ?? []).reduce(
    (acc, p) => ({ esperado: acc.esperado + Number(p.total), recaudado: acc.recaudado + Number(p.pagado) }),
    { esperado: 0, recaudado: 0 },
  );

export interface ListadoExternos {
  patrullas: PatrullaExterna[];
  participantes: ParticipanteExterno[];
}

/** Códigos de error de negocio que devuelve la BD. */
export type CodigoErrorExterno =
  | 'VALIDACION'
  | 'DNI_DUPLICADO'
  | 'DNI_ES_SCOUT'
  | 'COD_DUPLICADO'
  | 'COD_ES_SCOUT'
  | 'PATRULLA_DUPLICADA'
  | 'GRUPO_DUPLICADO';

export class ParticipanteExternoError extends Error {
  constructor(
    message: string,
    public readonly code?: CodigoErrorExterno,
    /** Campo del formulario al que corresponde el error. */
    public readonly campo?: string,
    /** Fila (1-based) del integrante que falló al guardar una patrulla. */
    public readonly fila?: number,
  ) {
    super(message);
    this.name = 'ParticipanteExternoError';
  }
}

interface RpcResultado {
  success: boolean;
  error?: string;
  code?: CodigoErrorExterno;
  campo?: string;
  fila?: number;
  [k: string]: unknown;
}

/** Desempaqueta la respuesta estándar { success, error } de las RPC. */
async function llamarRpc<T extends RpcResultado>(
  fn: string,
  params: Record<string, unknown>,
  mensajeFallo: string,
): Promise<T> {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    // Solo el código: no registrar datos personales en la consola
    console.error(`[${fn}]`, error.code);
    throw new ParticipanteExternoError(mensajeFallo);
  }
  const r = data as T;
  if (!r?.success) {
    throw new ParticipanteExternoError(r?.error || mensajeFallo, r?.code, r?.campo, r?.fila);
  }
  return r;
}

/** Quita el id (va aparte) y deja solo los datos del participante. */
const datosParticipante = ({ id: _id, ...datos }: ParticipanteExternoData & { id?: string }) => datos;

/**
 * Cambia SOLO la patrulla de un participante (scout del grupo o externo),
 * sin tocar sus datos. null = "Sin patrulla". La BD impide mezclar orígenes:
 * scouts solo en patrullas del grupo y externos solo en patrullas externas.
 * Devuelve la patrulla de origen para poder deshacer.
 */
export async function moverDePatrulla(
  tipo: 'scout' | 'externo',
  participanteId: string,
  patrullaId: string | null,
): Promise<string | null> {
  const r = await llamarRpc<RpcResultado & { patrulla_origen?: string | null }>(
    'api_mover_participante_actividad',
    { p_tipo: tipo, p_participante_id: participanteId, p_patrulla_id: patrullaId },
    'No se pudo mover el participante',
  );
  return r.patrulla_origen ?? null;
}

// ============= SERVICIO =============

export const ParticipantesExternosService = {
  async listar(actividadId: string): Promise<ListadoExternos> {
    const r = await llamarRpc<RpcResultado & ListadoExternos>(
      'api_listar_participantes_externos',
      { p_actividad_id: actividadId },
      'No se pudo cargar los participantes externos',
    );
    return { patrullas: r.patrullas ?? [], participantes: r.participantes ?? [] };
  },

  /** Alta suelta, edición o cambio de patrulla de UN participante. */
  async guardar(
    actividadId: string,
    datos: ParticipanteExternoData,
    patrullaId: string | null,
    id?: string,
  ): Promise<string> {
    const r = await llamarRpc<RpcResultado & { id: string }>(
      'api_guardar_participante_externo',
      {
        p_actividad_id: actividadId,
        p_datos: datos,
        p_patrulla_id: patrullaId,
        p_id: id ?? null,
      },
      'No se pudo guardar el participante',
    );
    return r.id;
  },

  async eliminar(id: string): Promise<void> {
    await llamarRpc('api_eliminar_participante_externo', { p_id: id }, 'No se pudo eliminar el participante');
  },

  /** Mueve un participante EXTERNO de patrulla (ver moverDePatrulla). */
  mover(participanteId: string, patrullaId: string | null): Promise<string | null> {
    return moverDePatrulla('externo', participanteId, patrullaId);
  },

  /** Guarda cabecera + integrantes en una sola transacción (todo o nada). */
  async guardarPatrulla(
    actividadId: string,
    patrulla: PatrullaExternaData,
    patrullaId?: string,
    eliminarIds: string[] = [],
  ): Promise<string> {
    const r = await llamarRpc<RpcResultado & { id: string }>(
      'api_guardar_patrulla_externa',
      {
        p_actividad_id: actividadId,
        p_grupo_scout_id: patrulla.grupo_scout_id,
        p_nombre: patrulla.nombre,
        p_integrantes: patrulla.integrantes.map((it) => ({ ...datosParticipante(it), id: it.id ?? null })),
        p_patrulla_id: patrullaId ?? null,
        p_eliminar_ids: eliminarIds,
      },
      'No se pudo guardar la patrulla',
    );
    return r.id;
  },

  /** conIntegrantes=false → los integrantes pasan a "Sin patrulla". */
  async eliminarPatrulla(patrullaId: string, conIntegrantes: boolean): Promise<void> {
    await llamarRpc(
      'api_eliminar_patrulla_externa',
      { p_patrulla_id: patrullaId, p_con_integrantes: conIntegrantes },
      'No se pudo eliminar la patrulla',
    );
  },

  async listarGrupos(): Promise<GrupoScoutOpcion[]> {
    const r = await llamarRpc<RpcResultado & { data: GrupoScoutOpcion[] }>(
      'api_listar_grupos_scout_evento',
      {},
      'No se pudo cargar los grupos scout',
    );
    return r.data ?? [];
  },

  /** Estado de pago de todas las patrullas externas de la actividad. */
  async listarPagos(actividadId: string): Promise<PagosExternos> {
    const r = await llamarRpc<RpcResultado & PagosExternos>(
      'api_listar_pagos_patrullas_externas',
      { p_actividad_id: actividadId },
      'No se pudo cargar los pagos de las patrullas',
    );
    return { costo_por_participante: Number(r.costo_por_participante ?? 0), patrullas: r.patrullas ?? [] };
  },

  /** Registra un pago (total o parcial) de una patrulla externa. */
  async registrarPagoPatrulla(
    patrullaId: string,
    pago: {
      monto: number;
      metodo_pago?: string;
      fecha_pago?: string;
      comprobante_pago?: string;
      comprobante_nombre?: string;
      notas?: string;
    },
  ): Promise<void> {
    await llamarRpc(
      'api_registrar_pago_patrulla_externa',
      {
        p_patrulla_id: patrullaId,
        p_monto: pago.monto,
        p_metodo_pago: pago.metodo_pago ?? 'EFECTIVO',
        p_fecha_pago: pago.fecha_pago ?? null,
        p_comprobante_url: pago.comprobante_pago ?? null,
        p_comprobante_nombre: pago.comprobante_nombre ?? null,
        p_notas: pago.notas ?? null,
      },
      'No se pudo registrar el pago',
    );
  },

  /** Anula un pago registrado por error (queda en la auditoría). */
  async eliminarPagoPatrulla(pagoId: string): Promise<void> {
    await llamarRpc('api_eliminar_pago_patrulla_externa', { p_pago_id: pagoId }, 'No se pudo anular el pago');
  },

  /** "Buscar o crear": si ya existe la misma Región + Numeral, devuelve ese. */
  async crearGrupoExterno(grupo: GrupoScoutExternoData): Promise<{ id: string; existente: boolean }> {
    const r = await llamarRpc<RpcResultado & { id: string; existente: boolean }>(
      'api_crear_grupo_scout_externo',
      {
        p_nombre: grupo.nombre,
        p_numeral: grupo.numeral,
        p_localidad: grupo.localidad,
        p_region: grupo.region,
      },
      'No se pudo crear el grupo',
    );
    return { id: r.id, existente: r.existente };
  },
};

/** Etiqueta de las patrullas del grupo propio (no tienen grupo_scout_id). */
export const GRUPO_PROPIO = 'Nuestro grupo';

/** Grupo de una patrulla de la actividad: el externo o el propio. */
export const nombreGrupoPatrulla = (grupoNombre?: string | null): string => grupoNombre || GRUPO_PROPIO;

/** "Lima 12 · Grupo Scout Santa Rosa" para mostrar un grupo de forma única. */
export const etiquetaGrupo = (g: { region: string; numeral: string; nombre: string }) =>
  `${g.region} ${g.numeral} · ${g.nombre}`;
