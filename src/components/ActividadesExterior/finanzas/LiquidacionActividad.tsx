/**
 * Cierre (liquidación) de la actividad, migración 206.
 *
 *  1) Revisión: cuotas por cobrar, préstamos por devolver, donaciones con
 *     destino sin aplicar y aportes sin valorizar. Avisan, no bloquean.
 *  2) Arqueo: se cuenta el dinero real y se compara con el saldo del
 *     sistema. Si no cuadra, la diferencia se registra en el libro como
 *     ajuste de arqueo y hay que explicarla.
 *  3) Acta: queda congelado el resumen y, mientras esté liquidada, nada que
 *     mueva dinero o el costo real se puede cambiar.
 *  4) Reabrir exige motivo; el acta anterior queda en el historial.
 */
import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Lock, LockOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import {
  LiquidacionActividadService,
  type EstadoLiquidacion,
} from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';
import { formatearFecha } from '@/utils/dateUtils';

interface Props {
  actividadId: string;
  estado: EstadoLiquidacion | null;
  cargando: boolean;
  /** Permiso "Aprobar gastos": liquidar y reabrir. */
  puedeLiquidar: boolean;
  onCambio: () => void;
}

const redondear = (n: number) => Math.round(n * 100) / 100;
const FECHA_HORA: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };

const textoDiferencia = (d: number) =>
  d === 0 ? 'Cuadra' : d > 0 ? `Sobrante de ${formatMonto(d)}` : `Faltante de ${formatMonto(-d)}`;

const claseDiferencia = (d: number) => (d === 0 ? 'text-emerald-700' : d > 0 ? 'text-blue-700' : 'text-red-600');

const LiquidacionActividad: React.FC<Props> = ({ actividadId, estado, cargando, puedeLiquidar, onCambio }) => {
  const [contado, setContado] = useState('');
  const [observacion, setObservacion] = useState('');
  const [destino, setDestino] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [reabrir, setReabrir] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  const vigenteId = estado?.vigente?.id ?? null;
  useEffect(() => {
    setContado('');
    setObservacion('');
    setDestino('');
    setError(null);
    setMotivo('');
  }, [vigenteId]);

  if (!estado) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center" role="status">
        {cargando ? <Loader2 className="h-6 w-6 animate-spin mx-auto" aria-label="Cargando" /> : 'Sin datos'}
      </p>
    );
  }

  const { revision, vigente } = estado;
  const sistema = redondear(Number(revision.saldo_sistema));
  const n = contado.trim() === '' ? null : Number(contado);
  const contadoValido = n !== null && Number.isFinite(n) && n >= 0;
  const diferencia = contadoValido ? redondear(n! - sistema) : null;

  const validar = (): string | null => {
    if (!contadoValido) return 'Indica el dinero contado (0 o más)';
    if (diferencia !== 0 && observacion.trim().length < 5) return 'Hay diferencia: explica en la observación por qué (mínimo 5 caracteres)';
    return null;
  };

  const pedirConfirmacion = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validar();
    setError(err);
    if (!err) setConfirmar(true);
  };

  const liquidar = async () => {
    setEnviando(true);
    try {
      const dif = await LiquidacionActividadService.liquidar(actividadId, {
        saldo_contado: n!,
        observacion: observacion.trim() || undefined,
        destino_saldo: destino.trim() || undefined,
      });
      toast.success(dif === 0 ? 'Actividad liquidada: la caja cuadra' : `Actividad liquidada · ${textoDiferencia(dif).toLowerCase()} registrado`);
      setConfirmar(false);
      onCambio();
    } catch (err) {
      setConfirmar(false);
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const reabrirLiquidacion = async () => {
    if (motivo.trim().length < 5) return;
    setEnviando(true);
    try {
      await LiquidacionActividadService.reabrir(actividadId, motivo.trim());
      toast.success('Liquidación reabierta');
      setReabrir(false);
      onCambio();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const avisos = [
    revision.cuotas_pendientes > 0 && `Faltan cobrar ${formatMonto(revision.cuotas_pendientes)} de cuotas (si no se cobrarán, quedan como no cobradas).`,
    revision.por_devolver > 0 && `Quedan ${formatMonto(revision.por_devolver)} por devolver de adelantos y préstamos.`,
    revision.donaciones_por_aplicar > 0 && `Hay ${formatMonto(revision.donaciones_por_aplicar)} de donaciones con destino sin aplicar a gastos (rendición al donante).`,
    revision.aportes_sin_valorizar > 0 && `${revision.aportes_sin_valorizar} aporte(s) en especie sin valorizar: el costo real quedará incompleto.`,
  ].filter(Boolean) as string[];

  const historial = estado.historial.length > 0 && (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Liquidaciones anteriores ({estado.historial.length})</summary>
      <ul className="mt-2 space-y-2">
        {estado.historial.map((h) => (
          <li key={h.id} className="border-t pt-2">
            <p>
              Liquidada el {formatearFecha(h.liquidado_at, FECHA_HORA)}{h.liquidado_por_nombre ? ` por ${h.liquidado_por_nombre}` : ''} ·
              contado {formatMonto(h.saldo_contado)} ·{' '}
              <span className={claseDiferencia(Number(h.diferencia))}>{textoDiferencia(Number(h.diferencia))}</span>
            </p>
            <p className="text-muted-foreground">
              Reabierta el {formatearFecha(h.reabierta_at, FECHA_HORA)}{h.reabierta_por_nombre ? ` por ${h.reabierta_por_nombre}` : ''}: {h.motivo_reapertura}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );

  // ----------------------------------------------------------------- Acta
  if (vigente) {
    const r = vigente.resumen;
    const dif = Number(vigente.diferencia);
    return (
      <div className="space-y-4">
        <Card className="border-emerald-300">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-4 w-4" aria-hidden="true" /> Acta de liquidación
              </CardTitle>
              <CardDescription>
                Liquidada el {formatearFecha(vigente.liquidado_at, FECHA_HORA)}
                {vigente.liquidado_por_nombre ? ` por ${vigente.liquidado_por_nombre}` : ''}. Las finanzas de la actividad quedan cerradas.
              </CardDescription>
            </div>
            {puedeLiquidar && (
              <Button variant="outline" onClick={() => { setMotivo(''); setReabrir(true); }}>
                <LockOpen className="h-4 w-4 mr-2" aria-hidden="true" /> Reabrir
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><dt className="text-muted-foreground">Saldo según sistema</dt><dd className="text-lg font-semibold tabular-nums">{formatMonto(vigente.saldo_sistema)}</dd></div>
              <div><dt className="text-muted-foreground">Dinero contado</dt><dd className="text-lg font-semibold tabular-nums">{formatMonto(vigente.saldo_contado)}</dd></div>
              <div><dt className="text-muted-foreground">Arqueo</dt><dd className={`text-lg font-semibold tabular-nums ${claseDiferencia(dif)}`}>{textoDiferencia(dif)}</dd></div>
            </dl>
            {vigente.observacion && <p><span className="text-muted-foreground">Observación:</span> {vigente.observacion}</p>}
            {vigente.destino_saldo && <p><span className="text-muted-foreground">Destino del saldo:</span> {vigente.destino_saldo}</p>}
            {r && (
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t pt-3">
                <div><dt className="text-muted-foreground">Ingresos</dt><dd className="tabular-nums">{formatMonto(r.ingresos.total)}</dd></div>
                <div><dt className="text-muted-foreground">Gastos</dt><dd className="tabular-nums">{formatMonto(r.gastos.total)}</dd></div>
                <div><dt className="text-muted-foreground">Devoluciones</dt><dd className="tabular-nums">{formatMonto(r.devoluciones)}</dd></div>
                <div><dt className="text-muted-foreground">Por devolver</dt><dd className="tabular-nums">{formatMonto(r.por_devolver?.total ?? 0)}</dd></div>
                {r.costo_real && (
                  <>
                    <div><dt className="text-muted-foreground">Aportes en especie</dt><dd className="tabular-nums">{formatMonto(r.costo_real.especie)}</dd></div>
                    <div><dt className="text-muted-foreground">Costo real</dt><dd className="tabular-nums font-medium">{formatMonto(r.costo_real.total)}</dd></div>
                    {r.costo_real.por_participante !== null && (
                      <div><dt className="text-muted-foreground">Por participante</dt><dd className="tabular-nums">{formatMonto(r.costo_real.por_participante)}</dd></div>
                    )}
                  </>
                )}
                {r.restringido && r.restringido.por_aplicar > 0 && (
                  <div><dt className="text-muted-foreground">Donaciones sin aplicar</dt><dd className="tabular-nums">{formatMonto(r.restringido.por_aplicar)}</dd></div>
                )}
              </dl>
            )}
          </CardContent>
        </Card>
        {historial}

        <AlertDialog open={reabrir} onOpenChange={(o) => !enviando && setReabrir(o)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Reabrir la liquidación?</AlertDialogTitle>
              <AlertDialogDescription>
                Se podrán volver a registrar y corregir ingresos, gastos y aportes. El acta actual queda en el historial
                y el ajuste de arqueo se mantiene (fue un hecho real): al volver a liquidar se cuadra otra vez.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-1">
              <Label htmlFor="motivo-reapertura">Motivo</Label>
              <Textarea id="motivo-reapertura" value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Llegó una boleta que no se había registrado" aria-describedby="motivo-reapertura-ayuda" />
              <p id="motivo-reapertura-ayuda" className="text-xs text-muted-foreground">Obligatorio, mínimo 5 caracteres.</p>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={enviando}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={enviando || motivo.trim().length < 5}
                onClick={(e) => { e.preventDefault(); reabrirLiquidacion(); }}
              >
                {enviando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
                Reabrir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ----------------------------------------------------- Revisión y arqueo
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Antes de cerrar</CardTitle>
          <CardDescription>Revisa estos puntos. No impiden liquidar, pero lo pendiente quedará así en el acta.</CardDescription>
        </CardHeader>
        <CardContent>
          {avisos.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Todo en orden.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {avisos.map((a) => (
                <li key={a} className="flex items-start gap-2 text-amber-900">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" aria-hidden="true" /> {a}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Arqueo y liquidación</CardTitle>
          <CardDescription>
            Cuenta el dinero que realmente queda de la actividad (efectivo y cuentas) y compáralo con el sistema.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!estado.puede_liquidar ? (
            <p className="text-sm text-muted-foreground">
              La actividad está <strong>{estado.estado_actividad.toLowerCase().replace(/_/g, ' ')}</strong>. Se liquida cuando
              esté finalizada o cancelada. Saldo actual según el sistema: <span className="tabular-nums">{formatMonto(sistema)}</span>.
            </p>
          ) : !puedeLiquidar ? (
            <p className="text-sm text-muted-foreground">
              Saldo según el sistema: <span className="tabular-nums">{formatMonto(sistema)}</span>. Liquidar requiere el
              permiso “Aprobar gastos”.
            </p>
          ) : (
            <form onSubmit={pedirConfirmacion} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                <div>
                  <p className="text-sm text-muted-foreground">Saldo según el sistema</p>
                  <p className="text-xl font-semibold tabular-nums">{formatMonto(sistema)}</p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="liq-contado">Dinero contado (S/)</Label>
                  <Input id="liq-contado" inputMode="decimal" value={contado} className="tabular-nums"
                    onChange={(e) => { setContado(e.target.value); setError(null); }} />
                </div>
                <div aria-live="polite">
                  <p className="text-sm text-muted-foreground">Diferencia</p>
                  <p className={`text-xl font-semibold tabular-nums ${diferencia === null ? 'text-muted-foreground' : claseDiferencia(diferencia)}`}>
                    {diferencia === null ? '—' : textoDiferencia(diferencia)}
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="liq-observacion">
                  Observación {diferencia !== null && diferencia !== 0 ? '(obligatoria: explica la diferencia)' : '(opcional)'}
                </Label>
                <Textarea id="liq-observacion" value={observacion} maxLength={1000}
                  onChange={(e) => { setObservacion(e.target.value); setError(null); }}
                  placeholder="Ej. Vuelto no devuelto por el proveedor de transporte" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="liq-destino">Destino del saldo (opcional)</Label>
                <Input id="liq-destino" value={destino} maxLength={300} onChange={(e) => setDestino(e.target.value)}
                  placeholder="Ej. Pasa a la tesorería del grupo" aria-describedby="liq-destino-ayuda" />
                <p id="liq-destino-ayuda" className="text-xs text-muted-foreground">
                  Qué se hará con el dinero que sobra (o cómo se cubre lo que falta).
                </p>
              </div>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <div className="flex justify-end">
                <Button type="submit">
                  <Lock className="h-4 w-4 mr-2" aria-hidden="true" /> Liquidar actividad
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
      {historial}

      <AlertDialog open={confirmar} onOpenChange={(o) => !enviando && setConfirmar(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Liquidar la actividad?</AlertDialogTitle>
            <AlertDialogDescription>
              Contado {contadoValido ? formatMonto(n!) : '—'} frente a {formatMonto(sistema)} del sistema
              {diferencia ? ` · ${textoDiferencia(diferencia).toLowerCase()}, que se registrará como ajuste de arqueo` : ' · la caja cuadra'}.
              Después ya no se podrán cambiar ingresos, gastos ni aportes, salvo que se reabra.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={enviando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={enviando} onClick={(e) => { e.preventDefault(); liquidar(); }}>
              {enviando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              Liquidar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default LiquidacionActividad;
