/**
 * Registrar Puntaje Dialog — resultado de UN juego (bloque) por patrulla.
 *
 * Según la forma de puntuar de la actividad:
 *  - MANUAL:     puntaje (0–1000) + observaciones. Vacío = la patrulla no
 *                jugó (no se guarda), que es distinto de jugar y sacar 0.
 *  - POR_PUESTO: botones de puesto por patrulla; los puntos de cada puesto
 *                vienen de la configuración de la actividad. Ningún puesto
 *                es obligatorio; sin huecos (1° y 3° sin 2°); empates
 *                permitidos. Tocar el puesto elegido lo desmarca.
 * Las reglas comunes están en @/modules/puntajes; la BD las vuelve a validar.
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
import {
  ESTRATEGIAS,
  PUNTAJE_MAX,
  SelectorPuesto,
  leerPuntajeManual,
  puestosFaltantes,
  puntosDePuesto,
  type ModoPuntaje,
} from '@/modules/puntajes';
import { toast } from 'sonner';

interface ResultadoPatrulla {
  /** Modo manual: lo escrito (vacío = no jugó). */
  texto: string;
  observaciones: string;
  /** Modo por puesto: 1..4 (undefined = sin puesto). */
  puesto?: number;
}

const VACIO: ResultadoPatrulla = { texto: '', observaciones: '' };

/** Patrullas del grupo propio no tienen grupo_nombre (grupo_scout_id NULL). */
const GRUPO_PROPIO = 'Nuestro grupo';
const grupoDe = (p: PatrullaActividad) => p.grupo_nombre || GRUPO_PROPIO;
/** "Cóndores (Grupo Scout Santa Rosa)": nombre único aunque se repita entre grupos. */
const nombreCompleto = (p: PatrullaActividad) => `${p.nombre} (${grupoDe(p)})`;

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
  const estrategia = ESTRATEGIAS[porPuesto ? 'POR_PUESTO' : 'MANUAL'];
  const [patrullas, setPatrullas] = useState<PatrullaActividad[]>([]);
  const [resultados, setResultados] = useState<Map<string, ResultadoPatrulla>>(new Map());
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const [patrullasData, puntajesData] = await Promise.all([
        ActividadesExteriorService.listarPatrullasActividad(actividadId),
        ActividadesExteriorService.obtenerPuntajesBloque(bloqueId),
      ]);
      // Primero las del grupo propio, luego las externas agrupadas por grupo scout
      setPatrullas(
        [...patrullasData].sort((a, b) =>
          (a.grupo_nombre ?? '').localeCompare(b.grupo_nombre ?? '') || a.nombre.localeCompare(b.nombre),
        ),
      );

      const mapa = new Map<string, ResultadoPatrulla>();
      patrullasData.forEach((p) => {
        const existente = puntajesData.find((pu) => pu.patrulla_actividad_id === p.id);
        mapa.set(p.id, {
          // Sin fila = no jugó: el campo queda vacío, no en 0
          texto: existente ? String(existente.puntaje ?? 0) : '',
          observaciones: existente?.observaciones || '',
          puesto: existente?.puesto ?? undefined,
        });
      });
      setResultados(mapa);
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

  const actualizar = (patrullaId: string, cambios: Partial<ResultadoPatrulla>) =>
    setResultados((prev) => {
      const nuevo = new Map(prev);
      nuevo.set(patrullaId, { ...(nuevo.get(patrullaId) ?? VACIO), ...cambios });
      return nuevo;
    });

  // ---- Forma manual ----
  const lecturas = new Map(
    Array.from(resultados.entries()).map(([id, r]) => [id, leerPuntajeManual(r.texto)]),
  );
  const conErrores = Array.from(lecturas.values()).filter((l) => l.error).length;
  const jugaron = Array.from(lecturas.values()).filter((l) => l.valor !== null);
  const totalManual = jugaron.reduce((sum, l) => sum + (l.valor ?? 0), 0);

  // ---- Forma "por puesto" ----
  const conPuesto = Array.from(resultados.entries()).filter(([, r]) => r.puesto);
  // Sin huecos: 1°,1°,2° es válido (empate); 1° y 3° sin 2° no
  const faltantes = puestosFaltantes(conPuesto.map(([, r]) => r.puesto as number));
  const puntosDe = (puesto?: number) => puntosDePuesto(puntosPorPuesto, puesto);
  const totalPorPuesto = conPuesto.reduce((sum, [, r]) => sum + puntosDe(r.puesto), 0);
  const puestosVisibles = Math.min(puntosPorPuesto?.length ?? 0, patrullas.length);

  const guardarPuestos = async () => {
    const r = await ActividadesExteriorService.registrarPuestosBloque(
      bloqueId,
      conPuesto.map(([id, res]) => ({
        patrulla_actividad_id: id,
        puesto: res.puesto as number,
        observaciones: res.observaciones,
      })),
    );
    toast.success(r.registrados === 0 ? 'Resultado del juego borrado' : `Resultado guardado (${r.registrados} patrulla(s))`);
  };

  const guardarManual = async () => {
    // Se envían todas: las vacías (null) quitan un resultado anterior
    const r = await ActividadesExteriorService.registrarPuntajesMasivoBloque(
      bloqueId,
      Array.from(resultados.entries()).map(([id, res]) => ({
        patrulla_actividad_id: id,
        puntaje: lecturas.get(id)?.valor ?? null,
        observaciones: res.observaciones,
      })),
    );
    const partes = [`${r.puntajes_registrados} guardado(s)`];
    if (r.puntajes_quitados) partes.push(`${r.puntajes_quitados} quitado(s)`);
    toast.success(`Puntajes: ${partes.join(', ')}`);
  };

  const guardar = async () => {
    if (porPuesto && faltantes.length > 0) {
      toast.error(`Falta el ${faltantes.join('°, ')}° puesto: no puede haber huecos`);
      return;
    }
    if (!porPuesto && conErrores > 0) {
      toast.error('Corrige los puntajes marcados');
      return;
    }
    setGuardando(true);
    try {
      await (porPuesto ? guardarPuestos() : guardarManual());
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      toast.error((error as Error).message || 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  const invalido = porPuesto ? faltantes.length > 0 : conErrores > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" aria-hidden="true" />
            {estrategia.tituloRegistro}
          </DialogTitle>
          <DialogDescription>
            {bloqueNombre} · {estrategia.ayudaRegistro}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12" role="status" aria-label="Cargando">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : patrullas.length === 0 ? (
          <div className="text-center py-8 px-4">
            <AlertCircle className="h-10 w-10 text-yellow-500 mx-auto mb-3" aria-hidden="true" />
            <p className="font-medium">No hay patrullas en esta actividad</p>
            <p className="text-sm text-muted-foreground">
              Crea patrullas para esta actividad desde la pestaña "Patrullas".
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th scope="col" className="px-4 py-2 text-left font-medium">Patrulla</th>
                    <th scope="col" className={`px-4 py-2 text-left font-medium ${porPuesto ? '' : 'w-32'}`}>
                      {porPuesto ? 'Puesto' : 'Puntaje'}
                    </th>
                    <th scope="col" className="px-4 py-2 text-left font-medium">Observaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {patrullas.map((patrulla, i) => {
                    const res = resultados.get(patrulla.id) ?? VACIO;
                    const lectura = lecturas.get(patrulla.id);
                    const idError = `error-puntaje-${patrulla.id}`;
                    // Encabezado al empezar cada grupo: distingue patrullas con el mismo nombre
                    const nuevoGrupo = i === 0 || grupoDe(patrullas[i - 1]) !== grupoDe(patrulla);
                    return (
                      <React.Fragment key={patrulla.id}>
                      {nuevoGrupo && (
                        <tr className="bg-muted/40">
                          <th colSpan={3} scope="colgroup" className="px-4 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {grupoDe(patrulla)}
                          </th>
                        </tr>
                      )}
                      <tr>
                        <th scope="row" className="px-4 py-2 text-left font-normal">
                          <div className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs shrink-0"
                              style={{ backgroundColor: patrulla.color || '#6B7280' }}
                            >
                              {patrulla.icono || patrulla.nombre.charAt(0)}
                            </span>
                            <span className="font-medium">
                              {patrulla.nombre}
                              {/* El grupo ya está en el encabezado; aquí solo para lectores de pantalla */}
                              <span className="sr-only"> ({grupoDe(patrulla)})</span>
                            </span>
                          </div>
                        </th>
                        <td className="px-4 py-2">
                          {porPuesto ? (
                            <SelectorPuesto
                              cantidad={puestosVisibles}
                              valor={res.puesto}
                              onCambiar={(puesto) => actualizar(patrulla.id, { puesto })}
                              etiqueta={nombreCompleto(patrulla)}
                              puntosDe={puntosDe}
                            />
                          ) : (
                            <>
                              <Input
                                inputMode="numeric"
                                maxLength={String(PUNTAJE_MAX).length}
                                placeholder="No jugó"
                                aria-label={`Puntaje de ${nombreCompleto(patrulla)}`}
                                aria-invalid={!!lectura?.error}
                                aria-describedby={lectura?.error ? idError : undefined}
                                value={res.texto}
                                onChange={(e) => actualizar(patrulla.id, { texto: e.target.value })}
                                className={`text-center font-semibold ${lectura?.error ? 'border-red-500' : ''}`}
                              />
                              {lectura?.error && (
                                <p id={idError} className="mt-1 text-xs text-red-600">{lectura.error}</p>
                              )}
                            </>
                          )}
                        </td>
                        <td className="px-4 py-2">
                          <Input
                            aria-label={`Observaciones de ${nombreCompleto(patrulla)}`}
                            value={res.observaciones}
                            onChange={(e) => actualizar(patrulla.id, { observaciones: e.target.value })}
                            placeholder="Opcional..."
                          />
                        </td>
                      </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot className="bg-muted/30">
                  <tr>
                    <th scope="row" className="px-4 py-2 text-left font-bold">TOTAL</th>
                    <td colSpan={2} className="px-4 py-2 font-bold" aria-live="polite">
                      {porPuesto
                        ? `${totalPorPuesto} pts · ${conPuesto.length} con puesto`
                        : `${totalManual} pts · ${jugaron.length} de ${patrullas.length} jugaron`}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {porPuesto && faltantes.length > 0 && (
              <p className="text-sm text-amber-600 flex items-center gap-1" role="alert">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                Falta el {faltantes.join('°, ')}° puesto: después de un empate sigue el puesto siguiente (1°, 1°, 2°).
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={guardando || patrullas.length === 0 || invalido}>
            {guardando ? 'Guardando...' : 'Guardar resultado'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RegistrarPuntajeDialog;
