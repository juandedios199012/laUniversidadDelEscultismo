/**
 * Estado de pago de una patrulla externa: total (costo × integrantes),
 * pagado, saldo y detalle de cada pago (con voucher). Permite registrar
 * un nuevo pago y anular uno registrado por error.
 */
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Receipt, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  ParticipantesExternosService,
  type ResumenPagoPatrulla,
} from '@/services/participantesExternosService';

const soles = (n: number) => `S/ ${Number(n).toFixed(2)}`;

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
  open,
  onOpenChange,
  resumen,
  costoPorParticipante,
  puedeGestionar,
  onRegistrarPago,
  onCambio,
}) => {
  // Anular en dos pasos (evita borrados por error sin abrir otro diálogo)
  const [porAnular, setPorAnular] = useState<string | null>(null);
  const [anulando, setAnulando] = useState(false);

  useEffect(() => {
    if (!open) setPorAnular(null);
  }, [open]);

  if (!resumen) return null;

  const saldo = Number(resumen.total) - Number(resumen.pagado);

  const anular = async (pagoId: string) => {
    setAnulando(true);
    try {
      await ParticipantesExternosService.eliminarPagoPatrulla(pagoId);
      toast.success('Pago anulado');
      setPorAnular(null);
      onCambio();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setAnulando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-green-600" />
            Pagos · Patrulla {resumen.nombre}
          </DialogTitle>
          <DialogDescription>{resumen.grupo_nombre}</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg bg-muted/50 p-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              Total ({resumen.integrantes} integrante{resumen.integrantes === 1 ? '' : 's'} × {soles(costoPorParticipante)})
            </span>
            <strong>{soles(resumen.total)}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Pagado</span>
            <strong className="text-green-600">{soles(resumen.pagado)}</strong>
          </div>
          <div className="flex justify-between border-t pt-1">
            <span className="text-muted-foreground">{saldo >= 0 ? 'Saldo pendiente' : 'Saldo a favor'}</span>
            <strong className={saldo > 0 ? 'text-amber-600' : ''}>{soles(Math.abs(saldo))}</strong>
          </div>
        </div>

        {resumen.pagos.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Aún no hay pagos registrados.</p>
        ) : (
          <ul className="divide-y rounded-md border text-sm">
            {resumen.pagos.map((pg) => (
              <li key={pg.id} className="flex items-center gap-3 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{soles(pg.monto)} · {pg.metodo_pago}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {new Date(pg.fecha_pago + 'T00:00:00').toLocaleDateString('es-PE')}
                    {pg.notas && ` · ${pg.notas}`}
                  </p>
                </div>
                {pg.comprobante_url && (
                  <a
                    href={pg.comprobante_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-xs"
                    title={pg.comprobante_nombre ?? 'Ver comprobante'}
                  >
                    🧾 Voucher
                  </a>
                )}
                {puedeGestionar &&
                  (porAnular === pg.id ? (
                    <Button size="sm" variant="destructive" disabled={anulando} onClick={() => anular(pg.id)}>
                      Confirmar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => setPorAnular(pg.id)}
                      title="Anular este pago"
                      aria-label={`Anular pago de ${soles(pg.monto)}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ))}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {puedeGestionar && saldo > 0 && (
            <Button className="bg-green-600 hover:bg-green-700" onClick={onRegistrarPago}>
              <span className="font-bold mr-1">S/</span>
              Registrar pago
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PagosPatrullaDialog;
