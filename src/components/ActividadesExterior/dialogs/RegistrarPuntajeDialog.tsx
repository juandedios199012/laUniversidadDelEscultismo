/**
 * Registrar Puntaje Dialog — resultado de UN juego (bloque) por patrulla.
 *
 * Según la forma de puntuar de la actividad:
 *  - MANUAL:     tabla patrulla + puntaje (0-100) + observaciones.
 *  - POR_PUESTO: botones de puesto por patrulla; los puntos de cada puesto
 *                vienen de la configuración de la actividad. Ningún puesto
 *                es obligatorio; sin huecos (1° y 3° sin 2°); empates
 *                permitidos. Tocar el puesto elegido lo desmarca.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { Trophy, AlertCircle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ActividadesExteriorService, PatrullaActividad } from '@/services/actividadesExteriorService';
import type { ModoPuntaje } from '@/services/subcamposService';
import { puestosFaltantes } from '@/utils/puntajes';
import { toast } from 'sonner';

const COLOR_PUESTO: Record<number, string> = {
  1: 'bg-yellow-400 border-yellow-500 text-white',
  2: 'bg-gray-400 border-gray-500 text-white',
  3: 'bg-orange-400 border-orange-500 text-white',
  4: 'bg-blue-500 border-blue-600 text-white',
};

interface PuntajePatrulla {
  patrulla_actividad_id: string;
  puntaje: number;
  observaciones: string;
  /** Forma "por puesto": puesto 1..4 (undefined = sin puesto). */
  puesto?: number;
}

interface RegistrarPuntajeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actividadId: string;
  bloqueId: string;
  bloqueNombre: string;
  onSuccess: () => void;
  modoPuntaje?: ModoPuntaje;
  /** Puntos de cada puesto (índice 0 = 1°), según la configuración de la actividad. */
  puntosPorPuesto?: number[] | null;
}

const RegistrarPuntajeDialog: React.FC<RegistrarPuntajeDialogProps> = ({
  open,
  onOpenChange,
  actividadId,
  bloqueId,
  bloqueNombre,
  onSuccess,
  modoPuntaje = 'MANUAL',
  puntosPorPuesto,
}) => {
  const porPuesto = modoPuntaje === 'POR_PUESTO' && !!puntosPorPuesto?.length;
  const [patrullas, setPatrullas] = useState<PatrullaActividad[]>([]);
  const [puntajes, setPuntajes] = useState<Map<string, PuntajePatrulla>>(new Map());
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const [patrullasData, puntajesData] = await Promise.all([
        ActividadesExteriorService.listarPatrullasActividad(actividadId),
        ActividadesExteriorService.obtenerPuntajesBloque(bloqueId),
      ]);
      // Primero las patrullas del grupo, luego las externas agrupadas por grupo scout
      setPatrullas(
        [...patrullasData].sort((a, b) =>
          (a.grupo_nombre ?? '').localeCompare(b.grupo_nombre ?? '') || a.nombre.localeCompare(b.nombre),
        ),
      );

      const mapa = new Map<string, PuntajePatrulla>();
      patrullasData.forEach((p) => {
        const existente = puntajesData.find((pu) => pu.patrulla_actividad_id === p.id);
        mapa.set(p.id, {
          patrulla_actividad_id: p.id,
          puntaje: existente?.puntaje || 0,
          observaciones: existente?.observaciones || '',
          puesto: existente?.puesto ?? undefined,
        });
      });
      setPuntajes(mapa);
    } catch (error) {
      console.error('Error cargando patrullas/puntajes:', error);
      toast.error('Error al cargar patrullas y puntajes');
    } finally {
      setLoading(false);
    }
  }, [actividadId, bloqueId]);

  useEffect(() => {
    if (open) cargarDatos();
  }, [open, cargarDatos]);

  const actualizarPuntaje = (patrullaId: string, campo: 'puntaje' | 'observaciones', valor: string) => {
    setPuntajes((prev) => {
      const nuevo = new Map(prev);
      const actual = nuevo.get(patrullaId) || { patrulla_actividad_id: patrullaId, puntaje: 0, observaciones: '' };
      nuevo.set(patrullaId, {
        ...actual,
        [campo]: campo === 'puntaje' ? (parseInt(valor, 10) || 0) : valor,
      });
      return nuevo;
    });
  };

  const total = Array.from(puntajes.values()).reduce((sum, p) => sum + p.puntaje, 0);

  // ---- Forma "por puesto" ----
  const marcarPuesto = (patrullaId: string, puesto: number) =>
    setPuntajes((prev) => {
      const nuevo = new Map(prev);
      const actual = nuevo.get(patrullaId) || { patrulla_actividad_id: patrullaId, puntaje: 0, observaciones: '' };
      // Tocar el puesto ya elegido lo desmarca
      nuevo.set(patrullaId, { ...actual, puesto: actual.puesto === puesto ? undefined : puesto });
      return nuevo;
    });
  const conPuesto = Array.from(puntajes.values()).filter((p) => p.puesto);
  // Sin huecos: 1°,1°,2° es válido (empate); 1° y 3° sin 2° no
  const faltantes = puestosFaltantes(conPuesto.map((p) => p.puesto as number));
  const puntosDe = (puesto?: number) => (puesto ? puntosPorPuesto?.[puesto - 1] ?? 0 : 0);
  const totalPorPuesto = conPuesto.reduce((sum, p) => sum + puntosDe(p.puesto), 0);
  const puestosVisibles = Math.min(puntosPorPuesto?.length ?? 0, patrullas.length);

  const guardarPuestos = async () => {
    if (faltantes.length > 0) {
      toast.error(`Falta el ${faltantes.join('°, ')}° puesto: no puede haber huecos`);
      return;
    }
    setGuardando(true);
    try {
      const r = await ActividadesExteriorService.registrarPuestosBloque(
        bloqueId,
        conPuesto.map((p) => ({ patrulla_actividad_id: p.patrulla_actividad_id, puesto: p.puesto as number, observaciones: p.observaciones })),
      );
      toast.success(r.registrados === 0 ? 'Resultado del juego borrado' : `Resultado guardado (${r.registrados} patrulla(s))`);
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  const guardar = async () => {
    if (porPuesto) return guardarPuestos();
    setGuardando(true);
    try {
      const resultado = await ActividadesExteriorService.registrarPuntajesMasivoBloque(
        bloqueId,
        Array.from(puntajes.values()),
      );
      toast.success(`${resultado.puntajes_registrados} puntaje(s) guardado(s)`);
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      console.error('Error registrando puntajes:', error);
      toast.error('Error al registrar puntajes');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            {porPuesto ? 'Puestos del juego' : 'Puntajes por Patrulla'}
          </DialogTitle>
          <DialogDescription>
            {bloqueNombre}
            {porPuesto && ' · Marca el puesto de las patrullas que compitieron. Sin puesto = 0 puntos.'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : patrullas.length === 0 ? (
          <div className="text-center py-8 px-4">
            <AlertCircle className="h-10 w-10 text-yellow-500 mx-auto mb-3" />
            <p className="font-medium">No hay patrullas en esta actividad</p>
            <p className="text-sm text-muted-foreground">
              Crea patrullas para esta actividad desde la pestaña "Patrullas".
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">Patrulla</th>
                    <th className={`px-4 py-2 text-left font-medium ${porPuesto ? '' : 'w-28'}`}>
                      {porPuesto ? 'Puesto' : 'Puntaje'}
                    </th>
                    <th className="px-4 py-2 text-left font-medium">Observaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {patrullas.map((patrulla) => {
                    const puntaje = puntajes.get(patrulla.id);
                    return (
                      <tr key={patrulla.id}>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs"
                              style={{ backgroundColor: patrulla.color || '#6B7280' }}
                            >
                              {patrulla.icono || patrulla.nombre.charAt(0)}
                            </span>
                            <span className="font-medium">
                              {patrulla.nombre}
                              {/* Grupo de las patrullas externas: distingue "Cóndores" de dos grupos */}
                              {patrulla.grupo_nombre && (
                                <span className="block text-xs font-normal text-muted-foreground">{patrulla.grupo_nombre}</span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          {porPuesto ? (
                            <div className="flex items-center gap-1.5" role="radiogroup" aria-label={`Puesto de ${patrulla.nombre}`}>
                              {Array.from({ length: puestosVisibles }, (_, i) => i + 1).map((n) => {
                                const activo = puntaje?.puesto === n;
                                return (
                                  <button
                                    key={n}
                                    type="button"
                                    role="radio"
                                    aria-checked={activo}
                                    onClick={() => marcarPuesto(patrulla.id, n)}
                                    title={`${n}° puesto · ${puntosDe(n)} pts`}
                                    className={`w-9 h-9 rounded-full text-sm font-bold border-2 transition-colors ${
                                      activo ? COLOR_PUESTO[n] : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                                    }`}
                                  >
                                    {n}°
                                  </button>
                                );
                              })}
                              {puntaje?.puesto && (
                                <span className="ml-1 text-sm font-semibold">{puntosDe(puntaje.puesto)} pts</span>
                              )}
                            </div>
                          ) : (
                            <Input
                              type="number"
                              min={0}
                              max={100}
                              value={puntaje?.puntaje || 0}
                              onChange={(e) => actualizarPuntaje(patrulla.id, 'puntaje', e.target.value)}
                              className="text-center font-semibold"
                            />
                          )}
                        </td>
                        <td className="px-4 py-2">
                          <Input
                            value={puntaje?.observaciones || ''}
                            onChange={(e) => actualizarPuntaje(patrulla.id, 'observaciones', e.target.value)}
                            placeholder="Opcional..."
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-muted/30">
                  <tr>
                    <td className="px-4 py-2 font-bold">TOTAL</td>
                    <td className={`px-4 py-2 font-bold ${porPuesto ? '' : 'text-center'}`}>
                      {porPuesto ? `${totalPorPuesto} pts · ${conPuesto.length} con puesto` : total}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            {porPuesto && faltantes.length > 0 && (
              <p className="text-sm text-amber-600 flex items-center gap-1" role="alert">
                <AlertCircle className="h-4 w-4" />
                Falta el {faltantes.join('°, ')}° puesto: después de un empate sigue el puesto siguiente (1°, 1°, 2°).
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={guardar}
            disabled={guardando || patrullas.length === 0 || (porPuesto && faltantes.length > 0)}
          >
            {guardando ? 'Guardando...' : porPuesto ? 'Guardar resultado' : 'Guardar Puntajes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RegistrarPuntajeDialog;
