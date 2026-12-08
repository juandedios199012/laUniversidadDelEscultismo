/**
 * Registrar un ingreso de capital en la actividad. Los orígenes salen del
 * catálogo configurable (Configuración > Orígenes de ingreso); cada uno
 * trae su comportamiento: ingreso, préstamo de una persona o adelanto de
 * tesorería. Se guarda en el libro de Finanzas del grupo.
 * Un ingreso que no se devuelve puede marcarse CON DESTINO (fondo restringido).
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
  type MetodoPago,
  type TipoPrestamistaPersona,
} from '@/services/finanzasService';
import { ActividadesExteriorService } from '@/services/actividadesExteriorService';
import {
  FinanzasActividadService,
  OrigenesIngresoService,
  type OrigenIngreso,
} from '@/services/finanzasActividadService';
import { getFechaActual } from '@/utils/dateUtils';
import DestinoFondoCampos, { DESTINO_VACIO, validarDestino, type DestinoValor } from './DestinoFondoCampos';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actividadId: string;
  onSuccess: () => void;
}

const MAX_ARCHIVO = 10 * 1024 * 1024;

const RegistrarFondoDialog: React.FC<Props> = ({ open, onOpenChange, actividadId, onSuccess }) => {
  const [origenes, setOrigenes] = useState<OrigenIngreso[]>([]);
  const [cargandoOrigenes, setCargandoOrigenes] = useState(false);
  const [origenId, setOrigenId] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(getFechaActual());
  const [metodo, setMetodo] = useState<MetodoPago>('EFECTIVO');
  const [concepto, setConcepto] = useState('');
  const [contraparte, setContraparte] = useState('');
  const [tipoPrestamista, setTipoPrestamista] = useState<TipoPrestamistaPersona>('DIRIGENTE');
  const [vencimiento, setVencimiento] = useState('');
  const [numeroOperacion, setNumeroOperacion] = useState('');
  const [notas, setNotas] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [destino, setDestino] = useState<DestinoValor>(DESTINO_VACIO);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const archivoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMonto('');
    setFecha(getFechaActual());
    setMetodo('EFECTIVO');
    setConcepto('');
    setContraparte('');
    setTipoPrestamista('DIRIGENTE');
    setVencimiento('');
    setNumeroOperacion('');
    setNotas('');
    setArchivo(null);
    setDestino(DESTINO_VACIO);
    setErrores({});
    setCargandoOrigenes(true);
    OrigenesIngresoService.listar(true)
      .then((lista) => {
        setOrigenes(lista);
        setOrigenId(lista[0]?.id ?? '');
      })
      .catch((err) => toast.error((err as Error).message))
      .finally(() => setCargandoOrigenes(false));
  }, [open]);

  const origen = origenes.find((o) => o.id === origenId);
  const esPrestamo = origen?.comportamiento === 'PRESTAMO_PERSONA';
  const esAdelanto = origen?.comportamiento === 'ADELANTO_TESORERIA';
  const esIngreso = origen?.comportamiento === 'INGRESO';

  const validar = () => {
    const e: Record<string, string> = {};
    const n = Number(monto);
    if (!origen) e.origen = 'Elige el origen del ingreso';
    if (!monto.trim() || !Number.isFinite(n) || n <= 0) e.monto = 'Ingresa un monto mayor que 0';
    if (!fecha) e.fecha = 'Indica la fecha';
    if (esPrestamo && contraparte.trim().length < 2) e.contraparte = 'Indica quién presta el dinero';
    if (archivo && archivo.size > MAX_ARCHIVO) e.archivo = 'El comprobante no puede superar 10 MB';
    const errorDestino = esIngreso ? validarDestino(destino) : null;
    if (errorDestino) e.destino = errorDestino;
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validar() || !origen) return;
    setGuardando(true);
    try {
      let comprobante: { url: string; nombre: string } | undefined;
      if (archivo) {
        const subida = await ActividadesExteriorService.subirArchivo(actividadId, archivo, 'comprobante');
        comprobante = { url: subida.url, nombre: subida.nombre };
      }
      const transaccionId = await FinanzasActividadService.registrarFondo(actividadId, {
        origen_id: origen.id,
        monto: Number(monto),
        fecha,
        metodo_pago: metodo,
        concepto: concepto.trim() || undefined,
        numero_operacion: numeroOperacion.trim() || undefined,
        notas: notas.trim() || undefined,
        ...(esPrestamo
          ? { prestamista_nombre: contraparte.trim(), prestamista_tipo: tipoPrestamista, fecha_vencimiento: vencimiento || undefined }
          : { proveedor_beneficiario: contraparte.trim() || undefined }),
        comprobante_url: comprobante?.url,
        comprobante_nombre: comprobante?.nombre,
      });
      toast.success(`${origen.descripcion} registrado: S/ ${Number(monto).toFixed(2)}`);
      if (esIngreso && destino.conDestino) {
        try {
          await FinanzasActividadService.definirDestino(transaccionId, destino.destino.trim(), destino.rubroId);
        } catch (err) {
          // El ingreso ya quedó registrado: el destino se puede definir luego desde la lista
          toast.warning(`${(err as Error).message}. Defínelo desde la lista de ingresos.`);
        }
      }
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
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Origen *</legend>
              {cargandoOrigenes ? (
                <p className="text-sm text-muted-foreground" role="status">Cargando orígenes…</p>
              ) : origenes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No hay orígenes activos. Configúralos en Configuración &gt; Orígenes de ingreso.
                </p>
              ) : (
                <div role="radiogroup" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {origenes.map((o) => {
                    const activo = o.id === origenId;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        onClick={() => setOrigenId(o.id)}
                        className={`text-left rounded-lg border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          activo ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/50'
                        }`}
                      >
                        <span className="font-medium">{o.icono ? `${o.icono} ` : ''}{o.descripcion}</span>
                        {o.ayuda && <span className="block text-xs text-muted-foreground mt-1">{o.ayuda}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              {error('origen')}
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
                <Input id="fondo-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
                {error('fecha')}
              </div>
            </div>

            {esPrestamo && (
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

            {origen && !esAdelanto && (
              <div className="space-y-1">
                <Label htmlFor="fondo-contraparte">{esPrestamo ? 'Nombre de quien presta *' : 'Quién aporta (opcional)'}</Label>
                <Input
                  id="fondo-contraparte"
                  maxLength={200}
                  value={contraparte}
                  onChange={(e) => setContraparte(e.target.value)}
                  aria-invalid={!!errores.contraparte}
                  aria-describedby={errores.contraparte ? 'fondo-contraparte-error' : undefined}
                  placeholder={esPrestamo ? 'Ej. Juan Pérez' : 'Ej. Ferretería El Sol'}
                />
                {error('contraparte')}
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
                placeholder={origen?.descripcion ?? ''} />
            </div>

            {esIngreso && (
              <DestinoFondoCampos valor={destino} onChange={setDestino} error={errores.destino} idBase="fondo-destino" />
            )}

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
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando || !origen}>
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
