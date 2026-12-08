/**
 * Costo real de la actividad = desembolso (lo que salió de la caja) +
 * aportes en especie de terceros valorizados (lo donado o prestado).
 *
 * Los aportes NO mueven la caja: su valor de referencia es una cuenta de
 * memoria para conocer el costo completo (y por participante) y presupuestar
 * bien la próxima vez. Los bienes propios del grupo no se valorizan.
 * Un ítem es aporte si su modalidad tiene la forma de cobro "Aporte de
 * terceros" (Configuración > Modalidades) o, en el menú, si está "Donado".
 * Cada aporte puede llevar una constancia (se pide, no se exige).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Loader2, Paperclip, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  FinanzasActividadService,
  type AporteEspecie,
  type CajaActividad,
} from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';
import { validarComprobante } from './ComprobanteOpcional';

interface Props {
  actividadId: string;
  caja: CajaActividad;
  puedeValorizar: boolean;
  /** Recarga la caja (el costo real cambia al valorizar). */
  onCambio: () => void;
}

const claveDe = (a: AporteEspecie) => `${a.tipo_item}:${a.item_id}`;

const CostoRealActividad: React.FC<Props> = ({ actividadId, caja, puedeValorizar, onCambio }) => {
  const { costo_real: costo } = caja;
  const [aportes, setAportes] = useState<AporteEspecie[]>([]);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const aporteParaConstancia = useRef<AporteEspecie | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const lista = await FinanzasActividadService.listarAportes(actividadId);
      setAportes(lista);
      setValores(Object.fromEntries(lista.map((a) => [claveDe(a), a.valor_referencial_unitario?.toString() ?? ''])));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCargando(false);
    }
  }, [actividadId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const guardar = async (a: AporteEspecie) => {
    const clave = claveDe(a);
    const texto = (valores[clave] ?? '').trim();
    const valor = texto === '' ? null : Number(texto);
    if (valor !== null && (!Number.isFinite(valor) || valor < 0)) {
      toast.error('Ingresa un valor válido (0 o más)');
      return;
    }
    setGuardando(clave);
    try {
      await FinanzasActividadService.valorizarAporte(a.tipo_item, a.item_id, valor);
      toast.success('Valor guardado');
      await cargar();
      onCambio();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGuardando(null);
    }
  };

  const elegirConstancia = (a: AporteEspecie) => {
    aporteParaConstancia.current = a;
    archivoRef.current?.click();
  };

  const subirConstancia = async (archivo: File | null) => {
    const a = aporteParaConstancia.current;
    if (archivoRef.current) archivoRef.current.value = '';
    if (!archivo || !a) return;
    const error = validarComprobante(archivo);
    if (error) {
      toast.error(error);
      return;
    }
    setSubiendo(claveDe(a));
    try {
      await FinanzasActividadService.adjuntarConstanciaAporte(actividadId, a.tipo_item, a.item_id, archivo);
      toast.success('Constancia adjuntada');
      await cargar();
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo subir la constancia');
    } finally {
      setSubiendo(null);
    }
  };

  const cambiado = (a: AporteEspecie) =>
    (valores[claveDe(a)] ?? '').trim() !== (a.valor_referencial_unitario?.toString() ?? '');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Desembolso (salió de la caja)</p>
            <p className="text-2xl font-bold tabular-nums">{formatMonto(costo.desembolso)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <Gift className="h-4 w-4 text-violet-600" aria-hidden="true" /> Aportes en especie
            </p>
            <p className="text-2xl font-bold tabular-nums text-violet-700">{formatMonto(costo.especie)}</p>
            {costo.aportes_sin_valorizar > 0 && (
              <p className="text-xs text-amber-700">{costo.aportes_sin_valorizar} sin valorizar</p>
            )}
          </CardContent>
        </Card>
        <Card className="border-primary/40">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Costo real</p>
            <p className="text-2xl font-bold tabular-nums">{formatMonto(costo.total)}</p>
            {costo.por_participante !== null && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatMonto(costo.por_participante)} por participante ({costo.participantes})
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Aportes en especie</CardTitle>
          <CardDescription>
            Ítems de Logística, Materiales y Menú recibidos como donación o préstamo de terceros. Anota cuánto habría costado
            cada uno (precio de referencia por unidad): no mueve la caja, pero sí es costo de la actividad.
            Los bienes propios del grupo no se cuentan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cargando && aportes.length === 0 ? (
            <p className="py-6 text-center" role="status"><Loader2 className="h-6 w-6 animate-spin mx-auto" aria-label="Cargando" /></p>
          ) : aportes.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No hay ítems recibidos como aporte. En Logística o Materiales, elige una modalidad de tipo
              “Aporte de terceros” (p. ej. Donación o Préstamo).
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Aportes en especie y su valor de referencia</caption>
                <thead>
                  <tr className="border-b text-left">
                    <th scope="col" className="py-2 px-2">Ítem</th>
                    <th scope="col" className="py-2 px-2">Modalidad</th>
                    <th scope="col" className="py-2 px-2 text-right">Cantidad</th>
                    <th scope="col" className="py-2 px-2 text-right w-36">Valor c/u (S/)</th>
                    <th scope="col" className="py-2 px-2 text-right">Total</th>
                    <th scope="col" className="py-2 px-2 text-center">Constancia</th>
                  </tr>
                </thead>
                <tbody>
                  {aportes.map((a) => {
                    const clave = claveDe(a);
                    return (
                      <tr key={clave} className="border-b align-top">
                        <td className="py-2 px-2">
                          <p className="font-medium">{a.concepto}</p>
                          <p className="text-xs text-muted-foreground">{a.seccion}{a.aportante ? ` · ${a.aportante}` : ''}</p>
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">{a.modalidad_icono ? `${a.modalidad_icono} ` : ''}{a.modalidad}</td>
                        <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">{Number(a.cantidad)} {a.unidad}</td>
                        <td className="py-2 px-2 text-right">
                          {puedeValorizar ? (
                            <div className="flex items-center justify-end gap-1">
                              <Input
                                inputMode="decimal"
                                className="h-8 w-24 text-right tabular-nums"
                                value={valores[clave] ?? ''}
                                placeholder="—"
                                onChange={(e) => setValores((v) => ({ ...v, [clave]: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); guardar(a); } }}
                                aria-label={`Valor de referencia por unidad de ${a.concepto}`}
                              />
                              <Button
                                type="button" size="icon" variant="ghost" className="h-8 w-8"
                                disabled={!cambiado(a) || guardando === clave}
                                onClick={() => guardar(a)}
                                aria-label={`Guardar valor de ${a.concepto}`}
                              >
                                {guardando === clave
                                  ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                  : <Save className="h-4 w-4" aria-hidden="true" />}
                              </Button>
                            </div>
                          ) : (
                            <span className="tabular-nums">
                              {a.valor_referencial_unitario !== null ? formatMonto(a.valor_referencial_unitario) : '—'}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {a.valor_total !== null ? formatMonto(a.valor_total) : <span className="text-amber-700 text-xs">Sin valorizar</span>}
                        </td>
                        <td className="py-2 px-2 text-center whitespace-nowrap">
                          {a.constancias > 0 && (
                            <span className="text-xs text-muted-foreground mr-1" aria-label={`${a.constancias} constancias adjuntas`}>
                              📎 {a.constancias}
                            </span>
                          )}
                          {puedeValorizar && (
                            <Button
                              type="button" size="icon" variant="ghost" className="h-8 w-8"
                              disabled={subiendo === clave}
                              onClick={() => elegirConstancia(a)}
                              aria-label={`Adjuntar constancia de ${a.concepto} (opcional)`}
                              title="Adjuntar constancia (opcional)"
                            >
                              {subiendo === clave
                                ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                : <Paperclip className="h-4 w-4" aria-hidden="true" />}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <input
            ref={archivoRef}
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => subirConstancia(e.target.files?.[0] ?? null)}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default CostoRealActividad;
