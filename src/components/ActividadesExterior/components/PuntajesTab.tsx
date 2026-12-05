/**
 * Pestaña Puntajes de una actividad al aire libre:
 *  - forma de puntuar (ConfigPuntaje),
 *  - ranking por sub campo (si hay sub campos),
 *  - ranking general e historial de resultados.
 * Los resultados se registran desde cada juego en la pestaña Programa.
 */
import { useState, type ReactNode } from 'react';
import { Award, FileDown, FileSpreadsheet, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ActividadesExteriorService, type PuntajeActividad } from '@/services/actividadesExteriorService';
import { SubcamposService } from '@/services/subcamposService';
import type { DatosExportRanking } from '../utils/exportarRanking';
import { ListaRanking, agruparRanking } from '@/modules/puntajes';
import type { ConfigSubcamposState } from '../hooks/useConfigSubcampos';
import RankingSubcampos from './RankingSubcampos';
import { ConfigPuntaje } from './ConfigPuntaje';

interface Props {
  actividadId: string;
  puntajes: PuntajeActividad[];
  configSubcampos: ConfigSubcamposState;
  puedeConfigurar: boolean;
  puedeEliminar: boolean;
  /** Recarga la actividad (los puntajes cambian en la BD). */
  onCambio: () => void;
  /** Texto extra junto al nombre de una patrulla (p. ej. su grupo scout). */
  detallePatrulla?: (patrullaId: string) => ReactNode;
  /** Datos de la actividad para exportar el ranking a PDF / Excel. */
  exportacion: Pick<DatosExportRanking, 'actividad' | 'juegos' | 'grupoDePatrulla'>;
}

export default function PuntajesTab({
  actividadId,
  puntajes,
  configSubcampos,
  puedeConfigurar,
  puedeEliminar,
  onCambio,
  detallePatrulla,
  exportacion,
}: Props) {
  const [porEliminar, setPorEliminar] = useState<PuntajeActividad | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const ranking = agruparRanking(puntajes);
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);

  const exportar = async (formato: 'pdf' | 'excel') => {
    setExportando(formato);
    try {
      // Carga diferida: jsPDF / ExcelJS solo cuando se pide el archivo
      const [mod, subcampos] = await Promise.all([
        import('../utils/exportarRanking'),
        configSubcampos.subcampos.length > 0 ? SubcamposService.ranking(actividadId) : Promise.resolve([]),
      ]);
      const datos: DatosExportRanking = { ...exportacion, puntajes, subcampos };
      if (formato === 'pdf') mod.exportarRankingPDF(datos);
      else await mod.exportarRankingExcel(datos);
    } catch (error) {
      toast.error((error as Error).message || 'No se pudo generar el archivo');
    } finally {
      setExportando(null);
    }
  };

  const eliminar = async () => {
    if (!porEliminar) return;
    setEliminando(true);
    try {
      await ActividadesExteriorService.eliminarPuntaje(porEliminar.id);
      toast.success('Puntaje eliminado');
      onCambio();
    } catch (error) {
      toast.error((error as Error).message || 'No se pudo eliminar');
    } finally {
      setEliminando(false);
      setPorEliminar(null);
    }
  };

  return (
    <>
      <div className="mb-6">
        <ConfigPuntaje
          modo={configSubcampos.modoPuntaje}
          puntosPorPuesto={configSubcampos.puntosPorPuesto}
          puedeEditar={puedeConfigurar}
          onGuardar={async (modo, puntos) => {
            const ok = await configSubcampos.configurarPuntaje(modo, puntos);
            if (ok) onCambio(); // los resultados se recalculan en la BD
            return ok;
          }}
        />
      </div>

      {configSubcampos.subcampos.length > 0 && (
        <div className="mb-6">
          <RankingSubcampos
            actividadId={actividadId}
            modo={configSubcampos.modo}
            puntajes={puntajes}
            asignaciones={configSubcampos.subcampoDeJuego}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-yellow-500" aria-hidden="true" />
              Ranking de Patrullas
            </CardTitle>
            <CardDescription>
              Registra puntajes desde el juego correspondiente en la pestaña "Programa".
            </CardDescription>
            {ranking.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button size="sm" variant="outline" disabled={!!exportando} onClick={() => exportar('pdf')}>
                  <FileDown className="h-4 w-4 mr-2" aria-hidden="true" />
                  {exportando === 'pdf' ? 'Generando…' : 'Descargar PDF'}
                </Button>
                <Button size="sm" variant="outline" disabled={!!exportando} onClick={() => exportar('excel')}>
                  <FileSpreadsheet className="h-4 w-4 mr-2" aria-hidden="true" />
                  {exportando === 'excel' ? 'Generando…' : 'Descargar Excel'}
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {ranking.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No hay puntajes registrados</p>
            ) : (
              <ListaRanking filas={ranking} detalle={detallePatrulla} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Historial de Puntajes</CardTitle>
          </CardHeader>
          <CardContent>
            {puntajes.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No hay puntajes registrados</p>
            ) : (
              <ul className="space-y-2 max-h-[400px] overflow-y-auto">
                {puntajes.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 p-2 border-b">
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {p.patrulla_nombre}
                        {detallePatrulla?.(p.patrulla_actividad_id)}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {[p.bloque_nombre, p.observaciones].filter(Boolean).join(' · ') || 'Sin detalle'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary">{p.puntaje} pts</Badge>
                      {puedeEliminar && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          aria-label={`Eliminar ${p.puntaje} puntos de ${p.patrulla_nombre}${p.bloque_nombre ? ` en ${p.bloque_nombre}` : ''}`}
                          onClick={() => setPorEliminar(p)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={!!porEliminar} onOpenChange={(abierto) => !abierto && !eliminando && setPorEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este puntaje?</AlertDialogTitle>
            <AlertDialogDescription>
              {porEliminar &&
                `${porEliminar.patrulla_nombre} perderá ${porEliminar.puntaje} puntos${
                  porEliminar.bloque_nombre ? ` de "${porEliminar.bloque_nombre}"` : ''
                } y quedará como "no jugó" en ese juego.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={eliminando}
              onClick={(e) => {
                e.preventDefault(); // cerrar recién cuando termine
                eliminar();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {eliminando ? 'Eliminando…' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
