/**
 * Caja y capital de una actividad: UNA sola carga compartida por la
 * cabecera (Recaudado / Gastado / Saldo) y la pestaña Finanzas (DRY).
 * Los números salen de la BD (api_obtener_caja_actividad), no se recalculan
 * en el navegador.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  FinanzasActividadService,
  type CajaActividad,
  type FondoActividad,
} from '@/services/finanzasActividadService';

export interface FinanzasActividadState {
  caja: CajaActividad | null;
  fondos: FondoActividad[];
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
}

export function useFinanzasActividad(actividadId: string, habilitado: boolean): FinanzasActividadState {
  const [caja, setCaja] = useState<CajaActividad | null>(null);
  const [fondos, setFondos] = useState<FondoActividad[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    if (!habilitado) return;
    setCargando(true);
    try {
      const [c, f] = await Promise.all([
        FinanzasActividadService.obtenerCaja(actividadId),
        FinanzasActividadService.listarFondos(actividadId),
      ]);
      setCaja(c);
      setFondos(f);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }, [actividadId, habilitado]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { caja, fondos, cargando, error, recargar };
}
