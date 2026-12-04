/**
 * Gastos de la actividad: compras directas (se registran aquí) y el total
 * de ítems comprados de Menú, Materiales y Logística (se compran en su
 * pestaña; el detalle por rubro está en "Presupuesto").
 */
import React, { useState } from 'react';
import { Edit, FileText, Plus, ShoppingCart, Trash2 } from 'lucide-react';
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
import {
  ActividadesExteriorService,
  type CompraActividad,
  type ItemPresupuestoActividad,
} from '@/services/actividadesExteriorService';
import type { CajaActividad } from '@/services/finanzasActividadService';
import RegistrarCompraDialog from '../dialogs/RegistrarCompraDialog';
import { formatMonto } from '@/utils/formatoMoneda';
import { formatearFecha } from '@/utils/dateUtils';

interface Props {
  actividadId: string;
  compras: CompraActividad[];
  presupuesto: ItemPresupuestoActividad[];
  caja: CajaActividad | null;
  puedeRegistrar: boolean;
  puedeEditar: boolean;
  puedeEliminar: boolean;
  onCambio: () => void;
}

const GastosActividad: React.FC<Props> = ({
  actividadId, compras, presupuesto, caja, puedeRegistrar, puedeEditar, puedeEliminar, onCambio,
}) => {
  // undefined = cerrado · null = nueva · compra = editar
  const [compraDialogo, setCompraDialogo] = useState<CompraActividad | null | undefined>(undefined);
  const [porEliminar, setPorEliminar] = useState<CompraActividad | null>(null);
  const totalCompras = compras.reduce((s, c) => s + Number(c.monto_total), 0);

  const eliminar = async () => {
    if (!porEliminar) return;
    try {
      await ActividadesExteriorService.eliminarCompra(porEliminar.id);
      toast.success('Compra eliminada');
      onCambio();
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo eliminar');
    } finally {
      setPorEliminar(null);
    }
  };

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
                        {puedeEliminar && (
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setPorEliminar(compra)} aria-label={`Eliminar ${compra.concepto}`}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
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
      </CardContent>

      <RegistrarCompraDialog
        open={compraDialogo !== undefined}
        onOpenChange={(o) => !o && setCompraDialogo(undefined)}
        actividadId={actividadId}
        presupuesto={presupuesto}
        compra={compraDialogo ?? null}
        onSuccess={onCambio}
      />

      <AlertDialog open={!!porEliminar} onOpenChange={(o) => !o && setPorEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta compra?</AlertDialogTitle>
            <AlertDialogDescription>
              {porEliminar && `${porEliminar.concepto} · ${formatMonto(porEliminar.monto_total)}. `}
              Se quita de los gastos de la actividad y de Finanzas del grupo.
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
    </Card>
  );
};

export default GastosActividad;
