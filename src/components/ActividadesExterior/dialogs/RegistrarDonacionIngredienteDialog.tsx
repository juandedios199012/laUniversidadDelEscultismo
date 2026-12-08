/**
 * Registrar un ingrediente del menú recibido como DONACIÓN.
 * No es una compra: no entra a la caja. Su valor de referencia (por defecto
 * el precio estimado del menú) suma al COSTO REAL de la actividad.
 * Quién donó y la constancia se piden, pero son opcionales.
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { IngredienteMenu } from '@/services/actividadesExteriorService';
import { FinanzasActividadService } from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';
import ComprobanteOpcional, { validarComprobante } from '../finanzas/ComprobanteOpcional';

interface Props {
  actividadId: string;
  ingrediente: IngredienteMenu | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const RegistrarDonacionIngredienteDialog: React.FC<Props> = ({ actividadId, ingrediente, onOpenChange, onSuccess }) => {
  const [aportante, setAportante] = useState('');
  const [valor, setValor] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!ingrediente) return;
    setAportante('');
    setValor(ingrediente.precio_unitario ? String(ingrediente.precio_unitario) : '');
    setArchivo(null);
    setError(null);
  }, [ingrediente]);

  const n = valor.trim() === '' ? null : Number(valor);
  const total = ingrediente && n !== null && Number.isFinite(n) ? n * Number(ingrediente.cantidad || 0) : null;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingrediente) return;
    if (n !== null && (!Number.isFinite(n) || n < 0)) return setError('Ingresa un valor válido (0 o más)');
    const errorArchivo = validarComprobante(archivo);
    if (errorArchivo) return setError(errorArchivo);
    setGuardando(true);
    try {
      await FinanzasActividadService.registrarDonacionIngrediente(ingrediente.id, aportante.trim() || null, n);
      if (archivo) {
        try {
          await FinanzasActividadService.adjuntarConstanciaAporte(actividadId, 'ingrediente', ingrediente.id, archivo);
        } catch {
          toast.warning('La donación quedó registrada, pero no se pudo subir la constancia. Adjúntala desde Finanzas › Costo real.');
        }
      }
      toast.success('Donación registrada');
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={!!ingrediente} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={guardar} noValidate>
          <DialogHeader>
            <DialogTitle>🎁 Ingrediente donado</DialogTitle>
            <DialogDescription>
              {ingrediente && <><strong>{ingrediente.nombre}</strong> · {Number(ingrediente.cantidad)} {ingrediente.unidad}. </>}
              No sale de la caja, pero su valor cuenta en el costo real de la actividad.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1">
              <Label htmlFor="donacion-aportante">¿Quién lo donó? (opcional)</Label>
              <Input id="donacion-aportante" maxLength={200} value={aportante}
                onChange={(e) => setAportante(e.target.value)} placeholder="Ej. Familia Pérez" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="donacion-valor">Valor de referencia por {ingrediente?.unidad || 'unidad'} (S/)</Label>
              <Input
                id="donacion-valor"
                inputMode="decimal"
                value={valor}
                onChange={(e) => { setValor(e.target.value); setError(null); }}
                aria-describedby="donacion-valor-ayuda"
              />
              <p id="donacion-valor-ayuda" className="text-xs text-muted-foreground">
                Cuánto habría costado comprarlo (se propone el precio estimado del menú).
                {total !== null && ` Total: ${formatMonto(total)}.`}
              </p>
            </div>
            <ComprobanteOpcional
              id="donacion-constancia"
              archivo={archivo}
              onChange={(f) => { setArchivo(f); setError(null); }}
              etiqueta="Adjuntar constancia"
              ayuda="Foto del producto, mensaje o acta del donante."
            />
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>
              {guardando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              Registrar donación
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegistrarDonacionIngredienteDialog;
