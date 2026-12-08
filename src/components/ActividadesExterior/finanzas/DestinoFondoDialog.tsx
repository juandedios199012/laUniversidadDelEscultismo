/**
 * Definir, cambiar o quitar el destino de una donación ya registrada.
 * Quitarlo (pasa a ser libre) solo se puede si no tiene gastos aplicados.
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
import { FinanzasActividadService, type FondoActividad } from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';
import DestinoFondoCampos, { DESTINO_VACIO, validarDestino, type DestinoValor } from './DestinoFondoCampos';

interface Props {
  fondo: FondoActividad | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const DestinoFondoDialog: React.FC<Props> = ({ fondo, onOpenChange, onSuccess }) => {
  const [valor, setValor] = useState<DestinoValor>(DESTINO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!fondo) return;
    setValor(fondo.destino
      ? { conDestino: true, destino: fondo.destino.destino, rubroId: fondo.destino.rubro_id }
      : { ...DESTINO_VACIO, conDestino: true });
    setError(null);
  }, [fondo]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fondo) return;
    const err = validarDestino(valor);
    if (err) {
      setError(err);
      return;
    }
    setGuardando(true);
    try {
      await FinanzasActividadService.definirDestino(fondo.id, valor.conDestino ? valor.destino.trim() : '', valor.rubroId);
      toast.success(valor.conDestino ? 'Destino guardado' : 'La donación ahora es libre (caja común)');
      onOpenChange(false);
      onSuccess();
    } catch (ex) {
      setError((ex as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={!!fondo} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={guardar} noValidate>
          <DialogHeader>
            <DialogTitle>Destino de la donación</DialogTitle>
            <DialogDescription>
              {fondo && <><strong>{fondo.concepto}</strong> · {formatMonto(fondo.monto)}{fondo.contraparte ? ` · ${fondo.contraparte}` : ''}</>}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <DestinoFondoCampos valor={valor} onChange={(v) => { setValor(v); setError(null); }} error={error} idBase="editar-destino" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>
              {guardando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DestinoFondoDialog;
