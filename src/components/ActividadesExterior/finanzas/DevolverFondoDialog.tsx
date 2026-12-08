/**
 * Devolver (total o parcialmente) un adelanto de tesorería o un préstamo
 * con el dinero de la caja de la actividad. Pide el comprobante (opcional).
 */
import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { METODOS_PAGO, type MetodoPago } from '@/services/finanzasService';
import { FinanzasActividadService, type FondoActividad } from '@/services/finanzasActividadService';
import { ActividadesExteriorService } from '@/services/actividadesExteriorService';
import ComprobanteOpcional, { validarComprobante } from './ComprobanteOpcional';
import { getFechaActual } from '@/utils/dateUtils';
import { formatMonto } from '@/utils/formatoMoneda';

interface Props {
  actividadId: string;
  fondo: FondoActividad | null;
  /** Saldo actual de la caja: sugiere cuánto se puede devolver. */
  saldoCaja: number;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const DevolverFondoDialog: React.FC<Props> = ({ actividadId, fondo, saldoCaja, onOpenChange, onSuccess }) => {
  const pendiente = fondo?.prestamo?.saldo_pendiente ?? 0;
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(getFechaActual());
  const [metodo, setMetodo] = useState<MetodoPago>('EFECTIVO');
  const [notas, setNotas] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!fondo) return;
    // Sugerencia: lo que falta, sin pasar de lo que hay en caja
    const sugerido = Math.max(0, Math.min(pendiente, saldoCaja));
    setMonto(sugerido > 0 ? sugerido.toFixed(2) : '');
    setFecha(getFechaActual());
    setMetodo('EFECTIVO');
    setNotas('');
    setArchivo(null);
    setError(null);
  }, [fondo, pendiente, saldoCaja]);

  const n = Number(monto);
  const superaCaja = Number.isFinite(n) && n > saldoCaja;

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!fondo?.prestamo) return;
    if (!Number.isFinite(n) || n <= 0) return setError('Ingresa un monto mayor que 0');
    if (n > pendiente) return setError(`No puede superar lo que falta devolver (${formatMonto(pendiente)})`);
    const errorArchivo = validarComprobante(archivo);
    if (errorArchivo) return setError(errorArchivo);
    setGuardando(true);
    try {
      const comprobante = archivo
        ? await ActividadesExteriorService.subirArchivo(actividadId, archivo, 'comprobante')
        : null;
      await FinanzasActividadService.devolverFondo(fondo.prestamo.id, {
        monto: n,
        fecha,
        metodo_pago: metodo,
        notas: notas.trim() || undefined,
        comprobante_url: comprobante?.url,
        comprobante_nombre: comprobante?.nombre,
      });
      toast.success(`Devolución registrada: ${formatMonto(n)}`);
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={!!fondo} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={guardar} noValidate>
          <DialogHeader>
            <DialogTitle>Devolver {fondo?.origen_nombre.toLowerCase() ?? ''}</DialogTitle>
            <DialogDescription>
              {fondo?.contraparte ? `A ${fondo.contraparte}. ` : ''}Falta devolver <strong>{formatMonto(pendiente)}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="devolucion-monto">Monto (S/) *</Label>
                <Input
                  id="devolucion-monto"
                  inputMode="decimal"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  aria-invalid={!!error}
                  aria-describedby={error ? 'devolucion-error' : 'devolucion-ayuda'}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="devolucion-fecha">Fecha *</Label>
                <Input id="devolucion-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
            </div>
            <p id="devolucion-ayuda" className="text-xs text-muted-foreground">
              Saldo en caja: {formatMonto(saldoCaja)}
            </p>
            {superaCaja && (
              <p className="text-xs text-amber-700 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Supera el saldo de la caja: la caja quedará en negativo.
              </p>
            )}

            <div className="space-y-1">
              <Label htmlFor="devolucion-metodo">Método de pago</Label>
              <Select value={metodo} onValueChange={(v) => setMetodo(v as MetodoPago)}>
                <SelectTrigger id="devolucion-metodo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {METODOS_PAGO.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.emoji} {m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="devolucion-notas">Notas (opcional)</Label>
              <Input id="devolucion-notas" maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
            </div>

            <ComprobanteOpcional
              id="devolucion-archivo"
              archivo={archivo}
              onChange={(f) => { setArchivo(f); setError(null); }}
              ayuda="Voucher de la transferencia o recibo firmado por quien recibe."
            />

            {error && <p id="devolucion-error" role="alert" className="text-sm text-red-600">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>
              {guardando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              Registrar devolución
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DevolverFondoDialog;
