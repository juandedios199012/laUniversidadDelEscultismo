/**
 * Historial de pagos de un scout del grupo (migración 200): cada pago con su
 * fecha, método y comprobante, quién lo registró (dirigente o padre) y la
 * opción de anular uno hecho por error. Usa el historial genérico.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ActividadesExteriorService, type PagoParticipante } from '@/services/actividadesExteriorService';
import HistorialPagosDialog, { type PagoHistorial } from './HistorialPagosDialog';

/** Lo mínimo del participante que necesita el historial. */
export interface ScoutPago {
  id: string;
  scout_nombre: string;
  monto_a_pagar?: number | null;
  monto_pagado?: number | null;
}

interface Props {
  participante: ScoutPago | null;
  costoPorParticipante: number;
  puedeGestionar: boolean;
  onOpenChange: (open: boolean) => void;
  onRegistrarPago: () => void;
  /** Recarga la actividad (total pagado, caja). */
  onCambio: () => void;
}

const ETIQUETA_ORIGEN: Record<PagoParticipante['origen'], string | null> = {
  ADMIN: null,
  PORTAL: 'Padre',
  HISTORICO: 'Antes del historial',
  AJUSTE: 'Ajuste',
};

const aHistorial = (p: PagoParticipante): PagoHistorial => ({
  id: p.id,
  monto: Number(p.monto),
  fecha: p.fecha,
  metodo_pago: p.metodo_pago,
  notas: p.notas,
  comprobante_url: p.comprobante_url,
  etiqueta: ETIQUETA_ORIGEN[p.origen],
});

const PagosScoutDialog: React.FC<Props> = ({
  participante, costoPorParticipante, puedeGestionar, onOpenChange, onRegistrarPago, onCambio,
}) => {
  const [pagos, setPagos] = useState<PagoHistorial[]>([]);
  const [cargando, setCargando] = useState(false);
  const id = participante?.id;

  const cargar = useCallback(async () => {
    if (!id) return;
    setCargando(true);
    try {
      setPagos((await ActividadesExteriorService.listarPagosParticipante(id)).map(aHistorial));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (!participante) return null;

  const anular = async (pagoId: string) => {
    try {
      await ActividadesExteriorService.anularPagoParticipante(pagoId);
      toast.success('Pago anulado');
      await cargar();
      onCambio();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const pagado = pagos.reduce((s, p) => s + p.monto, 0);

  return (
    <HistorialPagosDialog
      open
      onOpenChange={onOpenChange}
      titulo={`Pagos · ${participante.scout_nombre}`}
      etiquetaTotal="Cuota"
      total={Number(participante.monto_a_pagar ?? costoPorParticipante)}
      pagado={cargando ? Number(participante.monto_pagado ?? 0) : pagado}
      pagos={pagos}
      cargando={cargando}
      puedeGestionar={puedeGestionar}
      onRegistrarPago={onRegistrarPago}
      onAnular={anular}
    />
  );
};

export default PagosScoutDialog;
