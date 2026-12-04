/**
 * Pagos de una patrulla externa: adapta su resumen al historial genérico
 * (HistorialPagosDialog). Total = costo por participante × integrantes.
 */
import React from 'react';
import { toast } from 'sonner';
import {
  ParticipantesExternosService,
  type ResumenPagoPatrulla,
} from '@/services/participantesExternosService';
import { formatMonto } from '@/utils/formatoMoneda';
import HistorialPagosDialog from './HistorialPagosDialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resumen: ResumenPagoPatrulla | null;
  costoPorParticipante: number;
  puedeGestionar: boolean;
  onRegistrarPago: () => void;
  onCambio: () => void;
}

const PagosPatrullaDialog: React.FC<Props> = ({
  open, onOpenChange, resumen, costoPorParticipante, puedeGestionar, onRegistrarPago, onCambio,
}) => {
  if (!resumen) return null;

  const anular = async (pagoId: string) => {
    try {
      await ParticipantesExternosService.eliminarPagoPatrulla(pagoId);
      toast.success('Pago anulado');
      onCambio();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <HistorialPagosDialog
      open={open}
      onOpenChange={onOpenChange}
      titulo={`Pagos · Patrulla ${resumen.nombre}`}
      descripcion={resumen.grupo_nombre}
      etiquetaTotal={`Total (${resumen.integrantes} integrante${resumen.integrantes === 1 ? '' : 's'} × ${formatMonto(costoPorParticipante)})`}
      total={Number(resumen.total)}
      pagado={Number(resumen.pagado)}
      pagos={resumen.pagos.map((pg) => ({
        id: pg.id,
        monto: Number(pg.monto),
        fecha: pg.fecha_pago,
        metodo_pago: pg.metodo_pago,
        notas: pg.notas,
        comprobante_url: pg.comprobante_url,
        comprobante_nombre: pg.comprobante_nombre,
      }))}
      puedeGestionar={puedeGestionar}
      onRegistrarPago={onRegistrarPago}
      onAnular={anular}
    />
  );
};

export default PagosPatrullaDialog;
