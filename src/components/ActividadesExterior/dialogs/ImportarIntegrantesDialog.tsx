/**
 * Importar integrantes pegando una tabla (Excel, Sheets, Word, PDF) o
 * subiendo el PDF. Muestra una VISTA PREVIA validada con las mismas reglas
 * del formulario antes de crear las filas: nada se agrega sin verlo.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, CheckCircle2, FileUp, Loader2 } from 'lucide-react';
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
import { participanteExternoSchema } from '@/schemas/participanteExternoSchema';
import { ErrorImportacion } from '@/utils/tablaImportada';
import {
  integrantesDesdePdf,
  integrantesDesdeTexto,
  type IntegranteInput,
  type ResultadoImportacion,
} from '../utils/importarIntegrantes';

const COLUMNAS_PREVIA: { campo: keyof IntegranteInput; label: string }[] = [
  { campo: 'nombres', label: 'Nombres' },
  { campo: 'apellidos', label: 'Apellidos' },
  { campo: 'dni', label: 'DNI' },
  { campo: 'edad', label: 'Edad' },
  { campo: 'codigo_asociado', label: 'Código' },
  { campo: 'contacto_emergencia', label: 'Contacto' },
  { campo: 'contacto_telefono', label: 'Número' },
];

/** Primera observación de un integrante según el schema del formulario. */
function observacion(it: IntegranteInput): string | null {
  const r = participanteExternoSchema.safeParse(it);
  return r.success ? null : r.error.issues[0]?.message ?? 'Revisar';
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Texto pegado en una celda del formulario (abre el diálogo ya leído). */
  textoInicial?: string;
  onImportar: (integrantes: IntegranteInput[]) => void;
}

const ImportarIntegrantesDialog: React.FC<Props> = ({ open, onOpenChange, textoInicial = '', onImportar }) => {
  const [texto, setTexto] = useState('');
  const [desdePdf, setDesdePdf] = useState<{ nombre: string; resultado: ResultadoImportacion } | null>(null);
  const [leyendoPdf, setLeyendoPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invertir, setInvertir] = useState(false);
  const archivoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTexto(textoInicial);
    setDesdePdf(null);
    setError(null);
    setInvertir(false);
  }, [open, textoInicial]);

  const resultado = useMemo<ResultadoImportacion | null>(() => {
    if (desdePdf) return desdePdf.resultado;
    return texto.trim() ? integrantesDesdeTexto(texto) : null;
  }, [texto, desdePdf]);

  // Vista previa (con nombres/apellidos invertidos si el usuario lo pidió)
  const filas = useMemo(
    () =>
      (resultado?.integrantes ?? []).map((it) => {
        const final = invertir ? { ...it, nombres: it.apellidos, apellidos: it.nombres } : it;
        return { it: final, obs: observacion(final) };
      }),
    [resultado, invertir],
  );
  const conObservaciones = filas.filter((f) => f.obs).length;

  const leerPdf = async (archivo: File | undefined) => {
    if (!archivo) return;
    setError(null);
    setLeyendoPdf(true);
    try {
      const r = await integrantesDesdePdf(archivo);
      setDesdePdf({ nombre: archivo.name, resultado: r });
      if (r.integrantes.length === 0) setError('No se encontraron integrantes en el PDF. Prueba copiando y pegando el cuadro.');
    } catch (err) {
      setDesdePdf(null);
      setError(err instanceof ErrorImportacion ? err.message : 'No se pudo leer el PDF');
    } finally {
      setLeyendoPdf(false);
      if (archivoRef.current) archivoRef.current.value = ''; // permite volver a elegir el mismo archivo
    }
  };

  const importar = () => {
    onImportar(filas.map((f) => f.it));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Importar integrantes</DialogTitle>
          <DialogDescription>
            Pega el cuadro completo (desde Excel, Google Sheets, Word o un PDF) o sube el PDF. El correlativo se
            ignora. Revisa la vista previa antes de agregar.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <Label htmlFor="importar-texto">Pega aquí la tabla</Label>
              <input
                ref={archivoRef}
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                id="importar-pdf"
                onChange={(e) => leerPdf(e.target.files?.[0])}
              />
              <Button type="button" variant="outline" size="sm" disabled={leyendoPdf} onClick={() => archivoRef.current?.click()}>
                {leyendoPdf ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileUp className="h-4 w-4 mr-2" />}
                {leyendoPdf ? 'Leyendo PDF…' : 'Subir PDF'}
              </Button>
            </div>
            <Textarea
              id="importar-texto"
              rows={5}
              className="font-mono text-xs"
              placeholder={'N°\tNombres\tApellidos\tDNI\tEdad\t…\n1\tJuan\tPérez López\t71234567\t14\t…'}
              value={desdePdf ? '' : texto}
              disabled={!!desdePdf}
              onChange={(e) => setTexto(e.target.value)}
              aria-describedby="importar-ayuda"
            />
            <p id="importar-ayuda" className="text-xs text-muted-foreground">
              {desdePdf ? (
                <>
                  Leído desde <strong>{desdePdf.nombre}</strong>.{' '}
                  <button type="button" className="underline" onClick={() => setDesdePdf(null)}>
                    Volver a pegar texto
                  </button>
                </>
              ) : (
                'Consejo: si el PDF no se pega bien, usa "Subir PDF": lee las columnas por su posición.'
              )}
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600 flex items-center gap-1">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {error}
            </p>
          )}

          {resultado && filas.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm" aria-live="polite">
                  <strong>{filas.length}</strong> integrante(s) detectado(s)
                  {conObservaciones > 0 && (
                    <span className="text-amber-600"> · {conObservaciones} con observaciones (podrás corregirlas en el formulario)</span>
                  )}
                  {resultado.descartadas > 0 && (
                    <span className="text-muted-foreground"> · {resultado.descartadas} línea(s) ignorada(s)</span>
                  )}
                </p>
                <Button type="button" variant="ghost" size="sm" aria-pressed={invertir} onClick={() => setInvertir((v) => !v)}>
                  <ArrowLeftRight className="h-4 w-4 mr-2" aria-hidden="true" />
                  Intercambiar nombres y apellidos
                </Button>
              </div>
              {resultado.metodo === 'deduccion' && (
                <p className="text-xs text-amber-700 bg-amber-50 rounded p-2">
                  El texto pegado no trae columnas (pasa al copiar de un PDF): se dedujeron por su contenido. Revisa
                  sobre todo nombres, apellidos y contacto.
                </p>
              )}
              <div className="border rounded-md overflow-x-auto max-h-80">
                <table className="w-full text-xs">
                  <caption className="sr-only">Vista previa de integrantes a importar</caption>
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th scope="col" className="px-2 py-1.5 text-left">#</th>
                      {COLUMNAS_PREVIA.map((c) => (
                        <th key={c.campo} scope="col" className="px-2 py-1.5 text-left whitespace-nowrap">{c.label}</th>
                      ))}
                      <th scope="col" className="px-2 py-1.5 text-left">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filas.map(({ it, obs }, i) => (
                      <tr key={i} className={obs ? 'bg-amber-50/60' : ''}>
                        <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                        {COLUMNAS_PREVIA.map((c) => (
                          <td key={c.campo} className="px-2 py-1.5 max-w-[12rem] truncate" title={String(it[c.campo] ?? '')}>
                            {String(it[c.campo] ?? '') || <span className="text-muted-foreground">—</span>}
                          </td>
                        ))}
                        <td className="px-2 py-1.5 whitespace-nowrap">
                          {obs ? (
                            <span className="text-amber-700 flex items-center gap-1">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {obs}
                            </span>
                          ) : (
                            <span className="text-green-700 flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Correcto
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {resultado && filas.length === 0 && !error && (
            <p className="text-sm text-muted-foreground">
              No se reconoció ningún integrante. Cada fila necesita al menos un DNI (8 a 12 dígitos).
            </p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" onClick={importar} disabled={filas.length === 0 || leyendoPdf}>
            Agregar {filas.length || ''} integrante(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportarIntegrantesDialog;
