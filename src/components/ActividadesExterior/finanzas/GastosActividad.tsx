/**
 * Gastos de la actividad: compras directas (se registran aquí) y el total
 * de ítems comprados de Menú, Materiales y Logística (se compran en su
 * pestaña; el detalle por rubro está en "Presupuesto").
 * Las compras no se borran: se anulan con motivo y quedan a la vista.
 */
import React, { useEffect, useState } from 'react';
import { Ban, Edit, FileText, Plus, ShoppingCart } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ActividadesExteriorService,
  type CompraActividad,
  type CompraAnulada,
  type ItemPresupuestoActividad,
} from '@/services/actividadesExteriorService';
import type { CajaActividad } from '@/services/finanzasActividadService';
import RegistrarCompraDialog from '../dialogs/RegistrarCompraDialog';
import AnularCompraDialog from './AnularCompraDialog';
import { formatMonto } from '@/utils/formatoMoneda';
import { formatearFecha } from '@/utils/dateUtils';

interface Props {
  actividadId: string;
  compras: CompraActividad[];
  presupuesto: ItemPresupuestoActividad[];
  caja: CajaActividad | null;
  puedeRegistrar: boolean;
  puedeEditar: boolean;
  /** Anular requiere aprobar_gastos (separación de funciones). */
  puedeAnular: boolean;
  onCambio: () => void;
}

const GastosActividad: React.FC<Props> = ({
  actividadId, compras, presupuesto, caja, puedeRegistrar, puedeEditar, puedeAnular, onCambio,
}) => {
  // undefined = cerrado · null = nueva · compra = editar
  const [compraDialogo, setCompraDialogo] = useState<CompraActividad | null | undefined>(undefined);
  const [porAnular, setPorAnular] = useState<CompraActividad | null>(null);
  const [anuladas, setAnuladas] = useState<CompraAnulada[]>([]);
  const totalCompras = compras.reduce((s, c) => s + Number(c.monto_total), 0);

  // Se recarga cuando cambian las compras (p. ej. después de anular una)
  useEffect(() => {
    let vigente = true;
    ActividadesExteriorService.listarComprasAnuladas(actividadId)
      .then((lista) => { if (vigente) setAnuladas(lista); })
      .catch((err) => {
        console.warn('No se pudieron cargar las compras anuladas:', err);
        if (vigente) setAnuladas([]);
      });
    return () => { vigente = false; };
  }, [actividadId, compras]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShoppingCart className="h-5 w-5" aria-hidden="true" /> Compras directas
          </CardTitle>
          <CardDescription>
            Gastos que no salen de un ítem planificado (taxis, imprevistos, etc.).
            {caja && caja.gastos.items > 0 &&
              ` Además, los ítems comprados de Menú, Materiales y Logística suman ${formatMonto(caja.gastos.items)} (detalle en Presupuesto).`}
          </CardDescription>
        </div>
        {puedeRegistrar && (
          <Button onClick={() => setCompraDialogo(null)}>
            <Plus className="h-4 w-4 mr-2" aria-hidden="true" /> Registrar compra
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {compras.length === 0 ? (
          <div className="text-center py-10">
            <ShoppingCart className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" aria-hidden="true" />
            <p className="text-muted-foreground">No hay compras directas registradas.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Compras directas de la actividad</caption>
              <thead>
                <tr className="border-b text-left">
                  <th scope="col" className="py-2 px-2">Fecha</th>
                  <th scope="col" className="py-2 px-2">Concepto</th>
                  <th scope="col" className="py-2 px-2">Proveedor</th>
                  <th scope="col" className="py-2 px-2 text-right">Monto</th>
                  <th scope="col" className="py-2 px-2 text-center">Comprobante</th>
                  <th scope="col" className="py-2 px-2"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {compras.map((compra) => (
                  <tr key={compra.id} className="border-b hover:bg-muted/50">
                    <td className="py-2 px-2 whitespace-nowrap">{formatearFecha(compra.fecha_compra, { day: '2-digit', month: 'short' })}</td>
                    <td className="py-2 px-2">
                      <p className="font-medium">{compra.concepto}</p>
                      {compra.descripcion && <p className="text-xs text-muted-foreground">{compra.descripcion}</p>}
                    </td>
                    <td className="py-2 px-2 text-muted-foreground">{compra.proveedor || '—'}</td>
                    <td className="py-2 px-2 text-right font-medium tabular-nums">{formatMonto(compra.monto_total)}</td>
                    <td className="py-2 px-2 text-center">
                      {compra.comprobante_url ? (
                        <Button size="sm" variant="ghost" asChild>
                          <a href={compra.comprobante_url} target="_blank" rel="noreferrer" aria-label={`Ver comprobante de ${compra.concepto}`}>
                            <FileText className="h-4 w-4 mr-1" aria-hidden="true" /> Ver
                          </a>
                        </Button>
                      ) : (
                        <Badge variant="outline" className="text-xs">{compra.tipo_comprobante}</Badge>
                      )}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex justify-end gap-1">
                        {puedeEditar && (
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setCompraDialogo(compra)}
                            aria-label={`Editar ${compra.concepto}`}>
                            <Edit className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                        {puedeAnular && (
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setPorAnular(compra)} aria-label={`Anular ${compra.concepto}`}>
                            <Ban className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td colSpan={3} className="py-2 px-2 text-right">Total compras directas</td>
                  <td className="py-2 px-2 text-right tabular-nums">{formatMonto(totalCompras)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {anuladas.length > 0 && (
          <details className="mt-4 rounded-md border p-3 text-sm">
            <summary className="cursor-pointer font-medium text-muted-foreground">
              Compras anuladas ({anuladas.length}) · no suman en la caja
            </summary>
            <ul className="mt-3 space-y-2">
              {anuladas.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium line-through decoration-muted-foreground/60">{a.concepto}</p>
                    <p className="text-xs text-muted-foreground">
                      Motivo: {a.motivo} · {a.anulado_por_nombre || 'Usuario desconocido'},{' '}
                      {formatearFecha(a.anulado_at, { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-muted-foreground">{formatMonto(a.monto_total)}</span>
                    {a.comprobante_url && (
                      <a href={a.comprobante_url} target="_blank" rel="noreferrer" className="text-xs underline"
                        aria-label={`Ver comprobante de ${a.concepto} (anulada)`}>
                        Comprobante
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>

      <RegistrarCompraDialog
        open={compraDialogo !== undefined}
        onOpenChange={(o) => !o && setCompraDialogo(undefined)}
        actividadId={actividadId}
        presupuesto={presupuesto}
        compra={compraDialogo ?? null}
        onSuccess={onCambio}
      />

      <AnularCompraDialog
        compra={porAnular}
        onOpenChange={(o) => !o && setPorAnular(null)}
        onSuccess={onCambio}
      />
    </Card>
  );
};

export default GastosActividad;
