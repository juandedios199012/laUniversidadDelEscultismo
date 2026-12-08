/**
 * Caja de la actividad: ¿cuánto tengo? Ingresos − gastos − devoluciones,
 * qué falta devolver (adelantos de tesorería y préstamos) y cuánto del
 * saldo está comprometido con donaciones con destino.
 */
import React from 'react';
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Undo2, Wallet } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { CajaActividad as Caja, FondoActividad } from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';

interface Props {
  caja: Caja;
  fondos: FondoActividad[];
  puedeGestionar: boolean;
  onDevolver: (fondo: FondoActividad) => void;
}

const Linea: React.FC<{ etiqueta: string; monto: number; sangria?: boolean }> = ({ etiqueta, monto, sangria }) =>
  monto ? (
    <div className={`flex justify-between text-sm ${sangria ? 'pl-4 text-muted-foreground' : ''}`}>
      <span>{etiqueta}</span>
      <span className="tabular-nums">{formatMonto(monto)}</span>
    </div>
  ) : null;

const CajaActividad: React.FC<Props> = ({ caja, fondos, puedeGestionar, onDevolver }) => {
  const { ingresos, gastos } = caja;
  const cuotas = ingresos.cuotas_scouts + ingresos.cuotas_externas;
  const avanceCuotas = caja.cuotas_esperadas > 0 ? Math.min(100, (cuotas / caja.cuotas_esperadas) * 100) : 0;
  const pendientes = fondos.filter((f) => f.prestamo && f.prestamo.saldo_pendiente > 0);
  const { restringido } = caja;

  return (
    <div className="space-y-4">
      {/* Lo principal primero: el saldo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <ArrowDownCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Ingresos
            </p>
            <p className="text-2xl font-bold text-emerald-600 tabular-nums">{formatMonto(ingresos.total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <ArrowUpCircle className="h-4 w-4 text-red-600" aria-hidden="true" /> Gastos
            </p>
            <p className="text-2xl font-bold tabular-nums">{formatMonto(gastos.total)}</p>
            {caja.devoluciones > 0 && (
              <p className="text-xs text-muted-foreground">+ devuelto {formatMonto(caja.devoluciones)}</p>
            )}
          </CardContent>
        </Card>
        <Card className={caja.saldo < 0 ? 'border-red-300' : ''}>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <Wallet className="h-4 w-4" aria-hidden="true" /> Saldo en caja
            </p>
            <p className={`text-2xl font-bold tabular-nums ${caja.saldo < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {formatMonto(caja.saldo)}
            </p>
            {caja.por_devolver.total > 0 && (
              <p className="text-xs text-amber-700">Por devolver: {formatMonto(caja.por_devolver.total)}</p>
            )}
            {restringido.por_aplicar > 0 && (
              <p className="text-xs text-muted-foreground tabular-nums">
                Comprometido (donaciones con destino): {formatMonto(restringido.por_aplicar)} · libre:{' '}
                {formatMonto(restringido.disponible_libre)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {restringido.disponible_libre < 0 && restringido.por_aplicar > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            Se usaron {formatMonto(-restringido.disponible_libre)} de donaciones con destino en otros gastos.
            Aplica a esas donaciones los gastos que financiaron (Ingresos → 🎯) o repón el dinero.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Detalle</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <p className="text-xs font-medium uppercase text-muted-foreground">Ingresos</p>
            <Linea etiqueta="Cuotas de scouts" monto={ingresos.cuotas_scouts} />
            <Linea etiqueta="Cuotas de patrullas externas" monto={ingresos.cuotas_externas} />
            {/* Capital por origen (catálogo configurable) */}
            {ingresos.capital_por_origen.map((o) => (
              <Linea key={o.id ?? o.nombre} etiqueta={`${o.icono ? `${o.icono} ` : ''}${o.nombre}`} monto={Number(o.monto)} />
            ))}
            <p className="text-xs font-medium uppercase text-muted-foreground pt-2">Gastos</p>
            <Linea etiqueta="Compras directas" monto={gastos.compras} />
            <Linea etiqueta="Ítems comprados (Menú, Materiales, Logística)" monto={gastos.items} />
            <Linea etiqueta="Devoluciones de adelantos y préstamos" monto={caja.devoluciones} />
            {!!caja.ajustes_arqueo && (
              <Linea
                etiqueta={caja.ajustes_arqueo > 0 ? 'Sobrante de arqueo (suma al saldo)' : 'Faltante de arqueo (resta del saldo)'}
                monto={Math.abs(caja.ajustes_arqueo)}
              />
            )}
            {caja.cuotas_esperadas > 0 && (
              <div className="pt-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span>Cuotas cobradas</span>
                  <span className="tabular-nums">{formatMonto(cuotas)} de {formatMonto(caja.cuotas_esperadas)}</span>
                </div>
                <Progress value={avanceCuotas} aria-label={`Cuotas cobradas: ${Math.round(avanceCuotas)}%`} />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Por devolver</CardTitle>
            <CardDescription>Adelantos de tesorería y préstamos pendientes.</CardDescription>
          </CardHeader>
          <CardContent>
            {pendientes.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No hay nada pendiente de devolver.</p>
            ) : (
              <ul className="space-y-2">
                {pendientes.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {f.origen_icono ? `${f.origen_icono} ` : ''}{f.contraparte || f.origen_nombre}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Falta {formatMonto(f.prestamo!.saldo_pendiente)} de {formatMonto(f.monto)}
                      </p>
                    </div>
                    {puedeGestionar && (
                      <Button size="sm" variant="outline" onClick={() => onDevolver(f)}>
                        <Undo2 className="h-4 w-4 mr-1" aria-hidden="true" /> Devolver
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CajaActividad;
