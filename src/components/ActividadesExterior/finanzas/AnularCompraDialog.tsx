/**
 * Anular una compra directa. Los gastos no se borran: la compra queda
 * archivada con el motivo, quién y cuándo, y sale de la caja y de Finanzas.
 * El comprobante se conserva.
 */
import React, { useEffect, useState } from 'react';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ActividadesExteriorService, type CompraActividad } from '@/services/actividadesExteriorService';
import { formatMonto } from '@/utils/formatoMoneda';

const MOTIVO_MINIMO = 5;

interface Props {
  compra: CompraActividad | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const AnularCompraDialog: React.FC<Props> = ({ compra, onOpenChange, onSuccess }) => {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (compra) {
      setMotivo('');
      setError('');
    }
  }, [compra]);

  const anular = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compra) return;
    if (motivo.trim().length < MOTIVO_MINIMO) {
      setError(`Indica el motivo (mínimo ${MOTIVO_MINIMO} caracteres)`);
      return;
    }
    setGuardando(true);
    try {
      await ActividadesExteriorService.anularCompra(compra.id, motivo.trim());
      toast.success('Compra anulada');
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError((err as Error).message || 'No se pudo anular la compra');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={!!compra} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={anular} noValidate>
          <DialogHeader>
            <DialogTitle>Anular compra</DialogTitle>
            <DialogDescription>
              {compra && <><strong>{compra.concepto}</strong> · {formatMonto(compra.monto_total)}. </>}
              Sale de los gastos de la actividad y de Finanzas, pero queda registrada como anulada
              (con el motivo, quién y cuándo) y su comprobante se conserva.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1 py-4">
            <Label htmlFor="anulacion-motivo">Motivo *</Label>
            <Textarea
              id="anulacion-motivo"
              rows={3}
              maxLength={500}
              value={motivo}
              onChange={(e) => { setMotivo(e.target.value); setError(''); }}
              placeholder="Ej.: registrada dos veces, monto equivocado, compra devuelta…"
              aria-invalid={!!error}
              aria-describedby={error ? 'anulacion-error' : undefined}
            />
            {error && <p id="anulacion-error" role="alert" className="text-sm text-red-600">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
            <Button type="submit" variant="destructive" disabled={guardando}>
              {guardando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              Anular compra
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AnularCompraDialog;
