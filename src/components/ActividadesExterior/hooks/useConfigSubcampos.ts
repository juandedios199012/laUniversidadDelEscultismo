/**
 * Configuración de los juegos de una actividad: modo de sub campos, lista de
 * sub campos, sub campo de cada juego y forma de puntuar (manual o por puesto).
 * Una sola carga compartida por las pestañas Programa, Sub Campos y Puntajes (DRY).
 */
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  SubcamposService,
  type ConfigSubcampos,
  type ModoSubcampos,
} from '@/services/subcamposService';
import type { ModoPuntaje } from '@/modules/puntajes';

const INICIAL: ConfigSubcampos = {
  modo: 'PATRULLAS',
  modoPuntaje: 'MANUAL',
  puntosPorPuesto: null,
  subcampos: [],
  subcampoDeJuego: new Map(),
};

export interface ConfigSubcamposState extends ConfigSubcampos {
  recargar: () => Promise<void>;
  cambiarModo: (modo: ModoSubcampos) => Promise<void>;
  /** Guarda la forma de puntuar (y los puntos por puesto). Devuelve true si se guardó. */
  configurarPuntaje: (modo: ModoPuntaje, puntosPorPuesto?: number[]) => Promise<boolean>;
  /** Asigna el sub campo de un juego y ofrece deshacer. */
  asignarJuego: (bloqueId: string, nombreJuego: string, subcampoId: string | null) => Promise<void>;
}

export function useConfigSubcampos(actividadId: string, habilitado: boolean): ConfigSubcamposState {
  const [config, setConfig] = useState<ConfigSubcampos>(INICIAL);

  const recargar = useCallback(async () => {
    if (!habilitado) return;
    try {
      setConfig(await SubcamposService.obtenerConfig(actividadId));
    } catch (err) {
      toast.error((err as Error).message);
    }
  }, [actividadId, habilitado]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const cambiarModo = async (modo: ModoSubcampos) => {
    try {
      await SubcamposService.cambiarModo(actividadId, modo);
      setConfig((c) => ({ ...c, modo }));
      toast.success(modo === 'JUEGOS' ? 'Sub campos por juegos' : 'Sub campos por patrullas');
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const configurarPuntaje = async (modoPuntaje: ModoPuntaje, puntosPorPuesto?: number[]) => {
    try {
      await SubcamposService.configurarPuntaje(actividadId, modoPuntaje, puntosPorPuesto);
      setConfig((c) => ({ ...c, modoPuntaje, puntosPorPuesto: puntosPorPuesto ?? c.puntosPorPuesto }));
      toast.success('Forma de puntuar guardada');
      return true;
    } catch (err) {
      toast.error((err as Error).message);
      return false;
    }
  };

  const asignarJuego = async (bloqueId: string, nombreJuego: string, subcampoId: string | null, esDeshacer = false) => {
    try {
      const anterior = await SubcamposService.asignarSubcampoJuego(bloqueId, subcampoId);
      // Actualización local: sin recargar toda la actividad
      setConfig((c) => {
        const mapa = new Map(c.subcampoDeJuego);
        if (subcampoId) mapa.set(bloqueId, subcampoId);
        else mapa.delete(bloqueId);
        return { ...c, subcampoDeJuego: mapa };
      });
      if (esDeshacer) return;
      const nombre = config.subcampos.find((s) => s.id === subcampoId)?.nombre ?? 'Sin sub campo';
      toast.success(`${nombreJuego} → ${nombre}`, {
        action: { label: 'Deshacer', onClick: () => asignarJuego(bloqueId, nombreJuego, anterior, true) },
      });
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return { ...config, recargar, cambiarModo, configurarPuntaje, asignarJuego };
}
