/**
 * Participantes externos de una actividad al aire libre.
 * Personas que no son miembros del grupo (p. ej. convocatoria nacional).
 *
 * Toda la lectura/escritura pasa por RPCs SECURITY DEFINER que validan el
 * permiso de Aire Libre en el servidor; la tabla no es accesible directamente.
 */
import { supabase } from '@/lib/supabase';
import type { ParticipanteExternoData } from '@/schemas/participanteExternoSchema';

export interface ParticipanteExterno
  extends Omit<ParticipanteExternoData, 'codigo_asociado' | 'contacto_emergencia' | 'contacto_telefono'> {
  id: string;
  created_at: string;
  codigo_asociado: string | null;
  /** Los contactos son null solo en registros creados antes de las migraciones 175/176. */
  contacto_emergencia: string | null;
  contacto_telefono: string | null;
}

/** Códigos de error de negocio que devuelve la BD. */
export type CodigoErrorParticipanteExterno =
  | 'VALIDACION'
  | 'DNI_DUPLICADO'
  | 'DNI_ES_SCOUT'
  | 'COD_DUPLICADO'
  | 'COD_ES_SCOUT';

export class ParticipanteExternoError extends Error {
  constructor(message: string, public readonly code?: CodigoErrorParticipanteExterno) {
    super(message);
    this.name = 'ParticipanteExternoError';
  }
}

interface RpcResultado<T = unknown> {
  success: boolean;
  error?: string;
  code?: CodigoErrorParticipanteExterno;
  data?: T;
  id?: string;
}

/** Desempaqueta la respuesta estándar { success, error } de las RPC. */
async function llamarRpc<T>(fn: string, params: Record<string, unknown>, mensajeFallo: string) {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    console.error(`[${fn}]`, error.code);
    throw new ParticipanteExternoError(mensajeFallo);
  }
  const resultado = data as RpcResultado<T>;
  if (!resultado?.success) {
    throw new ParticipanteExternoError(resultado?.error || mensajeFallo, resultado?.code);
  }
  return resultado;
}

export const ParticipantesExternosService = {
  async listar(actividadId: string): Promise<ParticipanteExterno[]> {
    const r = await llamarRpc<ParticipanteExterno[]>(
      'api_listar_participantes_externos',
      { p_actividad_id: actividadId },
      'No se pudo cargar los participantes externos',
    );
    return r.data ?? [];
  },

  /** Crea (sin id) o actualiza (con id) un participante. Devuelve su id. */
  async guardar(actividadId: string, datos: ParticipanteExternoData, id?: string): Promise<string> {
    const r = await llamarRpc(
      'api_guardar_participante_externo',
      {
        p_actividad_id: actividadId,
        p_nombres: datos.nombres,
        p_apellidos: datos.apellidos,
        p_dni: datos.dni,
        p_edad: datos.edad,
        p_contacto_emergencia: datos.contacto_emergencia,
        p_contacto_telefono: datos.contacto_telefono,
        p_codigo_asociado: datos.codigo_asociado ?? null,
        p_id: id ?? null,
      },
      'No se pudo guardar el participante',
    );
    return r.id as string;
  },

  async eliminar(id: string): Promise<void> {
    await llamarRpc(
      'api_eliminar_participante_externo',
      { p_id: id },
      'No se pudo eliminar el participante',
    );
  },
};
