/**
 * Ingresos de la actividad: resumen de cuotas (se registran en
 * Participantes) y capital (adelantos, préstamos, donaciones, otros).
 * Las donaciones con destino muestran cuánto se aplicó a gastos y cuánto
 * falta (rendición al donante).
 */
import React, { useState } from 'react';
import { FileText, ListChecks, Plus, Target, Trash2, Undo2 } from 'lucide-react';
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
import type { CajaActividad, FondoActividad } from '@/services/finanzasActividadService';
import { FinanzasActividadService } from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';
import { formatearFecha } from '@/utils/dateUtils';
import DestinoFondoDialog from './DestinoFondoDialog';
import AplicarDonacionDialog from './AplicarDonacionDialog';

interface Props {
  caja: CajaActividad;
  fondos: FondoActividad[];
  puedeGestionar: boolean;
  onRegistrar: () => void;
  onDevolver: (fondo: FondoActividad) => void;
  onCambio: () => void;
}

const ESTADO_PRESTAMO: Record<string, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Por devolver', clase: 'bg-amber-100 text-amber-800' },
  PARCIAL: { texto: 'Devuelto en parte', clase: 'bg-blue-100 text-blue-800' },
  PAGADO: { texto: 'Devuelto', clase: 'bg-green-100 text-green-800' },
  CANCELADO: { texto: 'Cancelado', clase: 'bg-gray-100 text-gray-700' },
};

const IngresosActividad: React.FC<Props> = ({ caja, fondos, puedeGestionar, onRegistrar, onDevolver, onCambio }) => {
  const [porEliminar, setPorEliminar] = useState<FondoActividad | null>(null);
  const [destinoDe, setDestinoDe] = useState<FondoActividad | null>(null);
  const [gastosDe, setGastosDe] = useState<FondoActividad | null>(null);
  const totalCapital = fondos.reduce((s, f) => s + Number(f.monto), 0);

  const eliminar = async () => {
    if (!porEliminar) return;
    try {
      await FinanzasActividadService.eliminarFondo(porEliminar.id);
      toast.success('Ingreso eliminado');
      onCambio();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setPorEliminar(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Cuotas</CardTitle>
          <CardDescription>Se registran en la pestaña Participantes (scouts) y en Participantes externos.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div><p className="text-muted-foreground">Scouts del grupo</p><p className="font-semibold tabular-nums">{formatMonto(caja.ingresos.cuotas_scouts)}</p></div>
          <div><p className="text-muted-foreground">Patrullas externas</p><p className="font-semibold tabular-nums">{formatMonto(caja.ingresos.cuotas_externas)}</p></div>
          <div><p className="text-muted-foreground">Esperado</p><p className="font-semibold tabular-nums">{formatMonto(caja.cuotas_esperadas)}</p></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">Capital</CardTitle>
            <CardDescription>
              Adelantos de tesorería, préstamos, donaciones y otros ingresos · Total {formatMonto(totalCapital)}
            </CardDescription>
          </div>
          {puedeGestionar && (
            <Button onClick={onRegistrar}>
              <Plus className="h-4 w-4 mr-2" aria-hidden="true" /> Registrar ingreso
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {fondos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Aún no hay capital registrado. Por ejemplo, un adelanto de tesorería para empezar a comprar.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Ingresos de capital de la actividad</caption>
                <thead>
                  <tr className="border-b text-left">
                    <th scope="col" className="py-2 px-2">Fecha</th>
                    <th scope="col" className="py-2 px-2">Origen</th>
                    <th scope="col" className="py-2 px-2">Concepto</th>
                    <th scope="col" className="py-2 px-2 text-right">Monto</th>
                    <th scope="col" className="py-2 px-2">Devolución</th>
                    <th scope="col" className="py-2 px-2"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {fondos.map((f) => {
                    const estado = f.prestamo ? ESTADO_PRESTAMO[f.prestamo.estado] : null;
                    const puedeDevolver = puedeGestionar && !!f.prestamo && f.prestamo.saldo_pendiente > 0;
                    const tieneDevoluciones = !!f.prestamo && f.prestamo.devoluciones.length > 0;
                    return (
                      <tr key={f.id} className="border-b align-top">
                        <td className="py-2 px-2 whitespace-nowrap">{formatearFecha(f.fecha, { day: '2-digit', month: 'short' })}</td>
                        <td className="py-2 px-2 whitespace-nowrap">{f.origen_icono ? `${f.origen_icono} ` : ''}{f.origen_nombre}</td>
                        <td className="py-2 px-2">
                          <p className="font-medium">{f.concepto}</p>
                          {f.contraparte && <p className="text-xs text-muted-foreground">{f.contraparte}</p>}
                          {f.destino && (
                            <div className="mt-1 space-y-0.5">
                              <Badge variant="outline" className="border-transparent bg-violet-100 text-violet-800 font-normal">
                                🎯 {f.destino.destino}{f.destino.rubro_nombre ? ` · ${f.destino.rubro_nombre}` : ''}
                              </Badge>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                Aplicado {formatMonto(f.destino.aplicado)}
                                {f.destino.por_aplicar > 0 ? ` · falta aplicar ${formatMonto(f.destino.por_aplicar)}` : ' · completa'}
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums font-medium">{formatMonto(f.monto)}</td>
                        <td className="py-2 px-2">
                          {estado ? (
                            <>
                            <Badge variant="outline" className={`border-transparent ${estado.clase}`}>
                              {estado.texto}
                              {f.prestamo!.saldo_pendiente > 0 && ` · falta ${formatMonto(f.prestamo!.saldo_pendiente)}`}
                            </Badge>
                            {tieneDevoluciones && (
                              <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                                {f.prestamo!.devoluciones.map((d) => (
                                  <li key={d.id} className="tabular-nums">
                                    {formatearFecha(d.fecha, { day: '2-digit', month: 'short' })} · {formatMonto(d.monto)}
                                    {d.comprobante_url && (
                                      <>
                                        {' · '}
                                        <a href={d.comprobante_url} target="_blank" rel="noreferrer" className="underline"
                                          aria-label={`Comprobante de la devolución del ${formatearFecha(d.fecha)}`}>
                                          comprobante
                                        </a>
                                      </>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground">No se devuelve</span>
                          )}
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex justify-end gap-1">
                            {f.comprobante_url && (
                              <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
                                <a href={f.comprobante_url} target="_blank" rel="noreferrer" aria-label={`Ver comprobante de ${f.concepto}`}>
                                  <FileText className="h-4 w-4" aria-hidden="true" />
                                </a>
                              </Button>
                            )}
                            {f.destino && (
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setGastosDe(f)}
                                aria-label={`Gastos financiados por ${f.concepto}`} title="Gastos financiados">
                                <ListChecks className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                            {puedeGestionar && f.comportamiento === 'INGRESO' && (
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setDestinoDe(f)}
                                aria-label={`${f.destino ? 'Cambiar' : 'Definir'} destino de ${f.concepto}`}
                                title={f.destino ? 'Cambiar destino' : 'Definir destino'}>
                                <Target className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                            {puedeDevolver && (
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onDevolver(f)}
                                aria-label={`Devolver ${f.concepto}`}>
                                <Undo2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                            {puedeGestionar && !tieneDevoluciones && (
                              <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => setPorEliminar(f)} aria-label={`Eliminar ${f.concepto}`}>
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <DestinoFondoDialog fondo={destinoDe} onOpenChange={(o) => !o && setDestinoDe(null)} onSuccess={onCambio} />
      <AplicarDonacionDialog
        fondo={gastosDe}
        puedeGestionar={puedeGestionar}
        onOpenChange={(o) => !o && setGastosDe(null)}
        onSuccess={onCambio}
      />

      <AlertDialog open={!!porEliminar} onOpenChange={(o) => !o && setPorEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este ingreso?</AlertDialogTitle>
            <AlertDialogDescription>
              {porEliminar && `${porEliminar.concepto} · ${formatMonto(porEliminar.monto)}. `}
              Se quita de la caja de la actividad y de Finanzas del grupo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={eliminar} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default IngresosActividad;
