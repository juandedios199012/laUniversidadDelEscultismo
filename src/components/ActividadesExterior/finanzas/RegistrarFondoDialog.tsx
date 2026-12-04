/**
 * Registrar un ingreso de capital en la actividad: adelanto de tesorería,
 * préstamo, donación u otros. Se guarda en el libro de Finanzas del grupo.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Paperclip } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  METODOS_PAGO,
  TIPOS_PRESTAMISTA,
  type CategoriaFinanzas,
  type MetodoPago,
  type TipoPrestamistaPersona,
} from '@/services/finanzasService';
import { ActividadesExteriorService } from '@/services/actividadesExteriorService';
import { FinanzasActividadService } from '@/services/finanzasActividadService';
import {
  CATEGORIAS_OTROS_INGRESOS,
  LISTA_ORIGENES_FONDO,
  ORIGENES_FONDO,
  type OrigenFondo,
} from '@/utils/origenesFondo';
import { getFechaActual } from '@/utils/dateUtils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actividadId: string;
  onSuccess: () => void;
}

const MAX_ARCHIVO = 10 * 1024 * 1024;

const RegistrarFondoDialog: React.FC<Props> = ({ open, onOpenChange, actividadId, onSuccess }) => {
  const [origen, setOrigen] = useState<OrigenFondo>('ADELANTO_TESORERIA');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(getFechaActual());
  const [metodo, setMetodo] = useState<MetodoPago>('EFECTIVO');
  const [concepto, setConcepto] = useState('');
  const [categoria, setCategoria] = useState<CategoriaFinanzas>('OTROS_INGRESOS');
  const [contraparte, setContraparte] = useState('');
  const [tipoPrestamista, setTipoPrestamista] = useState<TipoPrestamistaPersona>('DIRIGENTE');
  const [vencimiento, setVencimiento] = useState('');
  const [numeroOperacion, setNumeroOperacion] = useState('');
  const [notas, setNotas] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const archivoRef = useRef<HTMLInputElement>(null);

  const def = ORIGENES_FONDO[origen];

  useEffect(() => {
    if (!open) return;
    setOrigen('ADELANTO_TESORERIA');
    setMonto('');
    setFecha(getFechaActual());
    setMetodo('EFECTIVO');
    setConcepto('');
    setCategoria('OTROS_INGRESOS');
    setContraparte('');
    setTipoPrestamista('DIRIGENTE');
    setVencimiento('');
    setNumeroOperacion('');
    setNotas('');
    setArchivo(null);
    setErrores({});
  }, [open]);

  const validar = () => {
    const e: Record<string, string> = {};
    const n = Number(monto);
    if (!monto.trim() || !Number.isFinite(n) || n <= 0) e.monto = 'Ingresa un monto mayor que 0';
    if (!fecha) e.fecha = 'Indica la fecha';
    if (def.pidePrestamista && contraparte.trim().length < 2) e.contraparte = 'Indica quién presta el dinero';
    if (archivo && archivo.size > MAX_ARCHIVO) e.archivo = 'El comprobante no puede superar 10 MB';
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validar()) return;
    setGuardando(true);
    try {
      let comprobante: { url: string; nombre: string } | undefined;
      if (archivo) {
        const subida = await ActividadesExteriorService.subirArchivo(actividadId, archivo, 'comprobante');
        comprobante = { url: subida.url, nombre: subida.nombre };
      }
      await FinanzasActividadService.registrarFondo(actividadId, {
        origen,
        monto: Number(monto),
        fecha,
        metodo_pago: metodo,
        concepto: concepto.trim() || undefined,
        numero_operacion: numeroOperacion.trim() || undefined,
        notas: notas.trim() || undefined,
        ...(origen === 'OTROS' ? { categoria } : {}),
        ...(origen === 'PRESTAMO'
          ? { prestamista_nombre: contraparte.trim(), prestamista_tipo: tipoPrestamista, fecha_vencimiento: vencimiento || undefined }
          : { proveedor_beneficiario: contraparte.trim() || undefined }),
        comprobante_url: comprobante?.url,
        comprobante_nombre: comprobante?.nombre,
      });
      toast.success(`${def.etiqueta} registrado: S/ ${Number(monto).toFixed(2)}`);
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo registrar el ingreso');
    } finally {
      setGuardando(false);
    }
  };

  const error = (campo: string) =>
    errores[campo] ? <p id={`fondo-${campo}-error`} role="alert" className="text-xs text-red-600">{errores[campo]}</p> : null;

  return (
    <Dialog open={open} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <form onSubmit={guardar} noValidate>
          <DialogHeader>
            <DialogTitle>Registrar ingreso</DialogTitle>
            <DialogDescription>
              Capital de la actividad. Queda también en Finanzas del grupo, asociado a esta actividad.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Origen */}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Origen *</legend>
              <div role="radiogroup" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LISTA_ORIGENES_FONDO.map((o) => {
                  const activo = o.valor === origen;
                  return (
                    <button
                      key={o.valor}
                      type="button"
                      role="radio"
                      aria-checked={activo}
                      onClick={() => setOrigen(o.valor)}
                      className={`text-left rounded-lg border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        activo ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/50'
                      }`}
                    >
                      <span className="font-medium">{o.emoji} {o.etiqueta}</span>
                      <span className="block text-xs text-muted-foreground mt-1">{o.descripcion}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fondo-monto">Monto (S/) *</Label>
                <Input
                  id="fondo-monto"
                  inputMode="decimal"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  aria-invalid={!!errores.monto}
                  aria-describedby={errores.monto ? 'fondo-monto-error' : undefined}
                  placeholder="0.00"
                />
                {error('monto')}
              </div>
              <div className="space-y-1">
                <Label htmlFor="fondo-fecha">Fecha *</Label>
                <Input id="fondo-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)}
                  aria-invalid={!!errores.fecha} />
                {error('fecha')}
              </div>
            </div>

            {origen === 'PRESTAMO' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="fondo-prestamista-tipo">Quién presta</Label>
                  <Select value={tipoPrestamista} onValueChange={(v) => setTipoPrestamista(v as TipoPrestamistaPersona)}>
                    <SelectTrigger id="fondo-prestamista-tipo"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIPOS_PRESTAMISTA.map((t) => (
                        <SelectItem key={t.value} value={t.value}>{t.emoji} {t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="fondo-vencimiento">Devolver hasta (opcional)</Label>
                  <Input id="fondo-vencimiento" type="date" value={vencimiento} onChange={(e) => setVencimiento(e.target.value)} />
                </div>
              </div>
            )}

            {origen !== 'ADELANTO_TESORERIA' && (
              <div className="space-y-1">
                <Label htmlFor="fondo-contraparte">
                  {origen === 'PRESTAMO' ? 'Nombre de quien presta *' : 'Quién aporta (opcional)'}
                </Label>
                <Input
                  id="fondo-contraparte"
                  maxLength={200}
                  value={contraparte}
                  onChange={(e) => setContraparte(e.target.value)}
                  aria-invalid={!!errores.contraparte}
                  aria-describedby={errores.contraparte ? 'fondo-contraparte-error' : undefined}
                  placeholder={origen === 'PRESTAMO' ? 'Ej. Juan Pérez' : 'Ej. Ferretería El Sol'}
                />
                {error('contraparte')}
              </div>
            )}

            {origen === 'OTROS' && (
              <div className="space-y-1">
                <Label htmlFor="fondo-categoria">Tipo de ingreso</Label>
                <Select value={categoria} onValueChange={(v) => setCategoria(v as CategoriaFinanzas)}>
                  <SelectTrigger id="fondo-categoria"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS_OTROS_INGRESOS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.emoji} {c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fondo-metodo">Método de pago</Label>
                <Select value={metodo} onValueChange={(v) => setMetodo(v as MetodoPago)}>
                  <SelectTrigger id="fondo-metodo"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METODOS_PAGO.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.emoji} {m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="fondo-operacion">N° de operación (opcional)</Label>
                <Input id="fondo-operacion" maxLength={50} value={numeroOperacion} onChange={(e) => setNumeroOperacion(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="fondo-concepto">Concepto (opcional)</Label>
              <Input id="fondo-concepto" maxLength={200} value={concepto} onChange={(e) => setConcepto(e.target.value)}
                placeholder={def.etiqueta} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="fondo-notas">Notas (opcional)</Label>
              <Textarea id="fondo-notas" rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
            </div>

            <div className="space-y-1">
              <input
                ref={archivoRef}
                id="fondo-archivo"
                type="file"
                accept="image/*,application/pdf"
                className="sr-only"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => archivoRef.current?.click()}>
                <Paperclip className="h-4 w-4 mr-2" aria-hidden="true" />
                {archivo ? archivo.name : 'Adjuntar comprobante (opcional)'}
              </Button>
              {error('archivo')}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              {guardando ? 'Guardando…' : 'Registrar ingreso'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegistrarFondoDialog;
