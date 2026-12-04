/**
 * Historial de pagos de quien debe una cuota: total, pagado, saldo y cada
 * pago (con comprobante). Permite registrar un pago y anular uno hecho por
 * error. Lo usan los scouts del grupo y las patrullas externas (DRY):
 * cada uno solo adapta sus datos.
 */
import React, { useEffect, useState } from 'react';
import { Loader2, Receipt, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { METODOS_PAGO } from '@/services/finanzasService';
import { formatMonto } from '@/utils/formatoMoneda';
import { formatearFecha } from '@/utils/dateUtils';

export interface PagoHistorial {
  id: string;
  monto: number;
  fecha: string;
  metodo_pago: string;
  notas?: string | null;
  comprobante_url?: string | null;
  comprobante_nombre?: string | null;
  /** Marca opcional (p. ej. "Padre", "Ajuste"). */
  etiqueta?: string | null;
  /** Algunos registros no se pueden anular (p. ej. el total previo al historial). */
  anulable?: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  descripcion?: string;
  /** Texto de la línea del total (p. ej. "Total (4 integrantes × S/ 50)"). */
  etiquetaTotal: string;
  total: number;
  pagado: number;
  pagos: PagoHistorial[];
  cargando?: boolean;
  puedeGestionar: boolean;
  onRegistrarPago: () => void;
  /** Anula un pago; el diálogo muestra el resultado y el padre recarga. */
  onAnular: (pagoId: string) => Promise<void>;
}

const etiquetaMetodo = (valor: string) => {
  const m = METODOS_PAGO.find((x) => x.value === valor);
  return m ? `${m.emoji} ${m.label}` : valor;
};

const HistorialPagosDialog: React.FC<Props> = ({
  open, onOpenChange, titulo, descripcion, etiquetaTotal, total, pagado, pagos, cargando,
  puedeGestionar, onRegistrarPago, onAnular,
}) => {
  // Anular en dos pasos (evita borrados por error sin abrir otro diálogo)
  const [porAnular, setPorAnular] = useState<string | null>(null);
  const [anulando, setAnulando] = useState(false);

  useEffect(() => {
    if (!open) setPorAnular(null);
  }, [open]);

  const saldo = Number(total) - Number(pagado);

  const anular = async (pagoId: string) => {
    setAnulando(true);
    try {
      await onAnular(pagoId);
      setPorAnular(null);
    } finally {
      setAnulando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-green-600" aria-hidden="true" />
            {titulo}
          </DialogTitle>
          {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        </DialogHeader>

        <dl className="rounded-lg bg-muted/50 p-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{etiquetaTotal}</dt>
            <dd className="font-semibold tabular-nums">{formatMonto(total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Pagado</dt>
            <dd className="font-semibold text-green-600 tabular-nums">{formatMonto(pagado)}</dd>
          </div>
          <div className="flex justify-between border-t pt-1">
            <dt className="text-muted-foreground">{saldo >= 0 ? 'Saldo pendiente' : 'Saldo a favor'}</dt>
            <dd className={`font-semibold tabular-nums ${saldo > 0 ? 'text-amber-600' : ''}`}>{formatMonto(Math.abs(saldo))}</dd>
          </div>
        </dl>

        {cargando ? (
          <div className="flex justify-center py-6" role="status">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Cargando pagos" />
          </div>
        ) : pagos.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Aún no hay pagos registrados.</p>
        ) : (
          <ul className="divide-y rounded-md border text-sm max-h-72 overflow-y-auto" aria-label="Pagos registrados">
            {pagos.map((pg) => (
              <li key={pg.id} className="flex items-center gap-3 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className="font-medium">
                    <span className={pg.monto < 0 ? 'text-red-600' : ''}>{formatMonto(pg.monto)}</span>
                    {' · '}{etiquetaMetodo(pg.metodo_pago)}
                    {pg.etiqueta && (
                      <span className="ml-2 px-1.5 rounded bg-blue-100 text-blue-700 text-[11px] font-medium">{pg.etiqueta}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {formatearFecha(pg.fecha)}
                    {pg.notas && ` · ${pg.notas}`}
                  </p>
                </div>
                {pg.comprobante_url && (
                  <a
                    href={pg.comprobante_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-xs"
                    aria-label={`Ver comprobante del pago de ${formatMonto(pg.monto)}`}
                  >
                    🧾 Voucher
                  </a>
                )}
                {puedeGestionar && pg.anulable !== false &&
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
                      aria-label={`Anular pago de ${formatMonto(pg.monto)} del ${formatearFecha(pg.fecha)}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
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

export default HistorialPagosDialog;
