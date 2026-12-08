/**
 * Gastos financiados por una donación CON DESTINO (rendición al donante).
 * Se marcan los gastos de la actividad que paga la donación y cuánto de cada
 * uno (total o parcial: el resto sale de la caja común). Reglas (BD, 205):
 * lo aplicado no supera ni el gasto ni la donación, un gasto se financia con
 * una sola donación con destino y, si la donación tiene rubro, solo gastos
 * de ese rubro. Sin permiso de gestión, se ve en modo lectura.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  FinanzasActividadService,
  type FondoActividad,
  type GastoAplicable,
} from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';
import { formatearFecha } from '@/utils/dateUtils';

interface Props {
  fondo: FondoActividad | null;
  puedeGestionar: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

const AplicarDonacionDialog: React.FC<Props> = ({ fondo, puedeGestionar, onOpenChange, onSuccess }) => {
  const [gastos, setGastos] = useState<GastoAplicable[]>([]);
  /** gasto_id → monto aplicado (texto del input) */
  const [montos, setMontos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!fondo) return;
    setCargando(true);
    setError(null);
    FinanzasActividadService.listarGastosAplicables(fondo.id)
      .then((r) => {
        setGastos(r.gastos);
        setMontos(Object.fromEntries(
          r.gastos.filter((g) => g.aplicado_aqui > 0).map((g) => [g.id, String(g.aplicado_aqui)])));
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setCargando(false));
  }, [fondo]);

  const total = useMemo(
    () => redondear(Object.values(montos).reduce((s, v) => s + (Number(v) || 0), 0)),
    [montos],
  );
  const donacion = fondo?.monto ?? 0;
  const porAplicar = redondear(donacion - total);
  const excede = porAplicar < 0;
  const visibles = puedeGestionar ? gastos : gastos.filter((g) => g.aplicado_aqui > 0);

  const alternar = (g: GastoAplicable, marcado: boolean) => {
    setMontos((m) => {
      const copia = { ...m };
      if (marcado) {
        // Propone lo que alcance de la donación, sin pasar el costo del gasto
        const disponible = Math.max(0, redondear(donacion - total));
        copia[g.id] = String(Math.min(g.monto, disponible || g.monto));
      } else {
        delete copia[g.id];
      }
      return copia;
    });
    setError(null);
  };

  const validarMonto = (g: GastoAplicable): string | null => {
    const v = montos[g.id];
    if (v === undefined) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return 'Monto mayor que 0';
    if (n > g.monto) return `Máximo ${formatMonto(g.monto)}`;
    return null;
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fondo) return;
    if (gastos.some((g) => validarMonto(g))) {
      setError('Revisa los montos marcados');
      return;
    }
    if (excede) {
      setError(`Lo aplicado supera la donación por ${formatMonto(-porAplicar)}`);
      return;
    }
    setGuardando(true);
    try {
      await FinanzasActividadService.guardarAplicaciones(
        fondo.id,
        Object.entries(montos).map(([gasto_id, v]) => ({ gasto_id, monto: redondear(Number(v)) })),
      );
      toast.success('Gastos de la donación guardados');
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  const destino = fondo?.destino;

  return (
    <Dialog open={!!fondo} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <form onSubmit={guardar} noValidate className="flex flex-col min-h-0">
          <DialogHeader>
            <DialogTitle>Gastos financiados por la donación</DialogTitle>
            <DialogDescription>
              {fondo && <><strong>{fondo.concepto}</strong>{fondo.contraparte ? ` · ${fondo.contraparte}` : ''}. </>}
              {destino && <>Destino: {destino.destino}{destino.rubro_nombre ? ` (solo ${destino.rubro_nombre})` : ''}.</>}
            </DialogDescription>
          </DialogHeader>

          {/* Totales: siempre a la vista */}
          <div className="grid grid-cols-3 gap-2 py-3 text-center" aria-live="polite">
            <div className="rounded-md bg-muted p-2">
              <p className="text-xs text-muted-foreground">Donación</p>
              <p className="font-semibold tabular-nums">{formatMonto(donacion)}</p>
            </div>
            <div className="rounded-md bg-muted p-2">
              <p className="text-xs text-muted-foreground">Aplicado</p>
              <p className="font-semibold tabular-nums">{formatMonto(total)}</p>
            </div>
            <div className={`rounded-md p-2 ${excede ? 'bg-red-50 text-red-700' : 'bg-muted'}`}>
              <p className="text-xs text-muted-foreground">Por aplicar</p>
              <p className="font-semibold tabular-nums">{formatMonto(porAplicar)}</p>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {cargando ? (
              <p className="py-8 text-center" role="status"><Loader2 className="h-6 w-6 animate-spin mx-auto" aria-label="Cargando" /></p>
            ) : visibles.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {puedeGestionar
                  ? `Aún no hay gastos${destino?.rubro_nombre ? ` de ${destino.rubro_nombre}` : ''} en esta actividad.`
                  : 'Todavía no se aplicaron gastos a esta donación.'}
              </p>
            ) : (
              <table className="w-full text-sm">
                <caption className="sr-only">Gastos de la actividad que puede financiar la donación</caption>
                <thead>
                  <tr className="border-b text-left">
                    {puedeGestionar && <th scope="col" className="py-2 px-1 w-8"><span className="sr-only">Aplicar</span></th>}
                    <th scope="col" className="py-2 px-1">Gasto</th>
                    <th scope="col" className="py-2 px-1 text-right">Costo</th>
                    <th scope="col" className="py-2 px-1 text-right w-32">Paga la donación</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((g) => {
                    const marcado = montos[g.id] !== undefined;
                    const bloqueado = !!g.aplicado_otra;
                    const err = validarMonto(g);
                    return (
                      <tr key={g.id} className="border-b align-top">
                        {puedeGestionar && (
                          <td className="py-2 px-1">
                            <Checkbox
                              checked={marcado}
                              disabled={bloqueado}
                              onCheckedChange={(c) => alternar(g, c === true)}
                              aria-label={`Aplicar ${g.concepto}`}
                            />
                          </td>
                        )}
                        <td className="py-2 px-1">
                          <p className="font-medium">{g.concepto}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatearFecha(g.fecha, { day: '2-digit', month: 'short' })} · {g.tipo}
                            {g.rubro_nombre ? ` · ${g.rubro_icono ? `${g.rubro_icono} ` : ''}${g.rubro_nombre}` : ''}
                            {g.proveedor ? ` · ${g.proveedor}` : ''}
                          </p>
                          {bloqueado && (
                            <p className="text-xs text-amber-700">
                              Ya lo financia otra donación ({g.aplicado_otra!.concepto}: {formatMonto(g.aplicado_otra!.monto)})
                            </p>
                          )}
                        </td>
                        <td className="py-2 px-1 text-right tabular-nums">{formatMonto(g.monto)}</td>
                        <td className="py-2 px-1 text-right">
                          {puedeGestionar ? (
                            marcado && (
                              <>
                                <Input
                                  inputMode="decimal"
                                  className="h-8 text-right tabular-nums"
                                  value={montos[g.id]}
                                  onChange={(e) => { setMontos((m) => ({ ...m, [g.id]: e.target.value })); setError(null); }}
                                  aria-label={`Monto que paga la donación de ${g.concepto}`}
                                  aria-invalid={!!err}
                                />
                                {err && <p className="text-xs text-red-600">{err}</p>}
                              </>
                            )
                          ) : (
                            <span className="tabular-nums">{formatMonto(g.aplicado_aqui)}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {error && <p role="alert" className="pt-3 text-sm text-red-600">{error}</p>}

          <DialogFooter className="pt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>
              {puedeGestionar ? 'Cancelar' : 'Cerrar'}
            </Button>
            {puedeGestionar && (
              <Button type="submit" disabled={guardando || cargando || excede}>
                {guardando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
                Guardar
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AplicarDonacionDialog;
