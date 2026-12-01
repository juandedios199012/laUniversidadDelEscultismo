/**
 * Carga (una sola vez) los participantes externos de una actividad.
 * Lo usa ActividadDetalle para el total del encabezado y lo comparte con
 * la pestaña de externos, evitando dos consultas (DRY).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ParticipantesExternosService,
  type ListadoExternos,
  type PagosExternos,
} from '@/services/participantesExternosService';

const VACIO: ListadoExternos = { patrullas: [], participantes: [] };

export interface ParticipantesExternosState {
  listado: ListadoExternos;
  /** Estado de pago por patrulla externa (total, pagado, pagos). */
  pagos: PagosExternos | null;
  /** true solo durante la PRIMERA carga (las recargas no vacían la vista). */
  cargando: boolean;
  recargar: () => Promise<void>;
}

/**
 * @param habilitado false si el usuario no tiene permiso para ver participantes
 *                   (o los permisos aún no cargaron): no consulta nada.
 */
export function useParticipantesExternos(actividadId: string, habilitado: boolean): ParticipantesExternosState {
  const [listado, setListado] = useState<ListadoExternos>(VACIO);
  const [pagos, setPagos] = useState<PagosExternos | null>(null);
  const [cargando, setCargando] = useState(true);
  const cargadoUnaVez = useRef(false);

  const recargar = useCallback(async () => {
    if (!habilitado) return;
    try {
      // En paralelo: participantes y pagos se muestran siempre juntos
      const [nuevoListado, nuevosPagos] = await Promise.all([
        ParticipantesExternosService.listar(actividadId),
        ParticipantesExternosService.listarPagos(actividadId),
      ]);
      setListado(nuevoListado);
      setPagos(nuevosPagos);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      cargadoUnaVez.current = true;
      setCargando(false);
    }
  }, [actividadId, habilitado]);

  useEffect(() => {
    if (!cargadoUnaVez.current) setCargando(true);
    recargar();
  }, [recargar]);

  return { listado, pagos, cargando, recargar };
}
