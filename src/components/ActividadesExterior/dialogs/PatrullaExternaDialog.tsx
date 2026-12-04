/**
 * Registro / edición de una patrulla externa con sus integrantes, en un solo
 * paso (cabecera + detalle, como el Google Form). Se guarda todo o nada.
 *
 * UX:
 *  - Escritorio: tabla tipo planilla (encabezados una sola vez, anchos
 *    proporcionales al dato). Celular: una tarjeta por integrante.
 *    Es el MISMO marcado; solo cambia la grilla según el ancho.
 *  - Botones de guardado siempre visibles (pie fijo).
 *  - Foco inicial en Grupo Scout (orden natural de arriba hacia abajo).
 *  - Importar: pegar una tabla (Excel, Sheets, Word, PDF) en cualquier celda
 *    o subir el PDF abre una vista previa; al confirmar se reemplazan las
 *    filas vacías y se crean las que falten (con "Deshacer").
 */
import React, { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertTriangle, ClipboardPaste, Plus, Tent, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  INTEGRANTES_SUGERIDOS,
  patrullaExternaSchema,
  type PatrullaExternaData,
  type PatrullaExternaInput,
} from '@/schemas/participanteExternoSchema';
import {
  ParticipantesExternosService,
  ParticipanteExternoError,
  type GrupoScoutOpcion,
  type ParticipanteExterno,
  type PatrullaExterna,
} from '@/services/participantesExternosService';
import { ComboboxGrupoScout } from '../components/ComboboxGrupoScout';
import { CampoError } from '../components/CampoError';
import ImportarIntegrantesDialog from './ImportarIntegrantesDialog';
import { esIntegranteVacio, integranteVacio, type IntegranteInput } from '../utils/importarIntegrantes';

const INTEGRANTE_VACIO: IntegranteInput = integranteVacio();

/** ¿El texto pegado es una tabla (varias celdas) y no un solo valor? */
const esTablaPegada = (texto: string) => /[\t\n]/.test(texto.trim());

/**
 * Grilla compartida por el encabezado y cada fila (escritorio).
 * Columnas: # | Nombres | Apellidos | DNI | Edad | Código | Contacto | Número | 🗑
 * Anchos proporcionales al dato esperado (DNI 8 a 12 dígitos, Edad 2, etc.).
 */
const GRILLA_FILA =
  'md:grid-cols-[1.75rem_minmax(7rem,1.2fr)_minmax(7rem,1.2fr)_6.5rem_3.5rem_7.5rem_minmax(9rem,1.5fr)_8.5rem_2.25rem]';

interface Columna {
  campo: keyof IntegranteInput;
  label: string;
  obligatorio: boolean;
  /** Ocupa las 2 columnas en la tarjeta de celular. */
  anchoCompletoMovil?: boolean;
  props?: React.InputHTMLAttributes<HTMLInputElement>;
}

/** Orden = orden de tabulación. */
const COLUMNAS: Columna[] = [
  { campo: 'nombres', label: 'Nombres', obligatorio: true, props: { maxLength: 100 } },
  { campo: 'apellidos', label: 'Apellidos', obligatorio: true, props: { maxLength: 100 } },
  { campo: 'dni', label: 'DNI', obligatorio: true, props: { maxLength: 12, inputMode: 'numeric', placeholder: '8 a 12 dígitos' } },
  // Texto numérico (sin flechas ▲▼, que no sirven para edades y cambian con la rueda del mouse)
  { campo: 'edad', label: 'Edad', obligatorio: true, props: { maxLength: 2, inputMode: 'numeric' } },
  { campo: 'codigo_asociado', label: 'Código Asociado', obligatorio: false, props: { maxLength: 20, className: 'uppercase' } },
  { campo: 'contacto_emergencia', label: 'Contacto Emergencia', obligatorio: true, anchoCompletoMovil: true, props: { maxLength: 100, placeholder: 'Ej. Rosa Pérez (mamá)' } },
  { campo: 'contacto_telefono', label: 'Número de Contacto', obligatorio: true, props: { maxLength: 20, type: 'tel', inputMode: 'tel' } },
];

const aIntegrante = (p: ParticipanteExterno): IntegranteInput => ({
  id: p.id,
  nombres: p.nombres,
  apellidos: p.apellidos,
  dni: p.dni,
  edad: String(p.edad),
  codigo_asociado: p.codigo_asociado ?? '',
  contacto_emergencia: p.contacto_emergencia ?? '',
  contacto_telefono: p.contacto_telefono ?? '',
});

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actividadId: string;
  /** null = registrar patrulla nueva */
  patrulla: PatrullaExterna | null;
  integrantesActuales: ParticipanteExterno[];
  grupos: GrupoScoutOpcion[];
  cargandoGrupos: boolean;
  recargarGrupos: () => Promise<void>;
  onSaved: () => void;
}

const PatrullaExternaDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  actividadId,
  patrulla,
  integrantesActuales,
  grupos,
  cargandoGrupos,
  recargarGrupos,
  onSaved,
}) => {
  const esEdicion = patrulla !== null;
  const [eliminarIds, setEliminarIds] = useState<string[]>([]);
  const [importar, setImportar] = useState<{ abierto: boolean; texto: string }>({ abierto: false, texto: '' });

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    watch,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<PatrullaExternaInput, unknown, PatrullaExternaData>({
    resolver: zodResolver(patrullaExternaSchema),
    defaultValues: { grupo_scout_id: '', nombre: '', integrantes: [INTEGRANTE_VACIO, INTEGRANTE_VACIO] },
  });

  const { fields, append, remove, replace } = useFieldArray({ control, name: 'integrantes' });

  useEffect(() => {
    if (!open) return;
    setEliminarIds([]);
    reset(
      patrulla
        ? {
            grupo_scout_id: patrulla.grupo_scout_id,
            nombre: patrulla.nombre,
            integrantes: integrantesActuales.map(aIntegrante),
          }
        : // Se ofrecen 2 filas: el mínimo habitual de una patrulla
          { grupo_scout_id: '', nombre: '', integrantes: [INTEGRANTE_VACIO, INTEGRANTE_VACIO] },
    );
  }, [open, patrulla, integrantesActuales, reset]);

  const cantidad = watch('integrantes')?.length ?? 0;
  const fueraDeRango = cantidad < INTEGRANTES_SUGERIDOS.min || cantidad > INTEGRANTES_SUGERIDOS.max;

  const agregarFila = () => {
    append(INTEGRANTE_VACIO);
    // Foco en la nueva fila cuando ya exista en el DOM
    setTimeout(() => setFocus(`integrantes.${fields.length}.nombres`), 0);
  };

  const quitarFila = (index: number) => {
    const id = watch(`integrantes.${index}.id`);
    if (id) setEliminarIds((prev) => [...prev, id]);
    remove(index);
  };

  /** Pegar una tabla en cualquier celda abre la vista previa de importación. */
  const onPasteCelda = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const texto = e.clipboardData.getData('text/plain');
    if (!esTablaPegada(texto)) return; // un solo valor: pegado normal
    e.preventDefault();
    setImportar({ abierto: true, texto });
  };

  /** Agrega los importados: reemplaza filas vacías y crea las que falten. */
  const agregarImportados = (nuevos: IntegranteInput[]) => {
    const anteriores = getValues('integrantes');
    const conservados = anteriores.filter((it) => !esIntegranteVacio(it));
    replace([...conservados, ...nuevos]);
    // Muestra las observaciones en las celdas para corregirlas ahí mismo
    setTimeout(() => trigger('integrantes'), 0);
    toast.success(`${nuevos.length} integrante(s) agregado(s)`, {
      action: { label: 'Deshacer', onClick: () => replace(anteriores) },
    });
  };

  /** Enter no envía el formulario; en el último campo de la última fila agrega otra. */
  const onKeyDownFila = (e: React.KeyboardEvent<HTMLInputElement>, index: number, esUltimoCampo: boolean) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (esUltimoCampo && index === fields.length - 1) agregarFila();
  };

  const guardar = (registrarOtra: boolean) =>
    handleSubmit(async (datos) => {
      try {
        await ParticipantesExternosService.guardarPatrulla(actividadId, datos, patrulla?.id, eliminarIds);
        toast.success(`Patrulla ${datos.nombre} guardada (${datos.integrantes.length} integrantes)`);
        onSaved();
        if (registrarOtra) {
          // Mantiene el grupo: lo habitual es registrar varias patrullas del mismo grupo
          reset({ grupo_scout_id: datos.grupo_scout_id, nombre: '', integrantes: [INTEGRANTE_VACIO, INTEGRANTE_VACIO] });
          setEliminarIds([]);
          setTimeout(() => setFocus('nombre'), 0);
        } else {
          onOpenChange(false);
        }
      } catch (err) {
        const e = err as ParticipanteExternoError;
        // El error del servidor se muestra en la celda exacta (UX)
        if (e.fila && e.campo) {
          const ruta = `integrantes.${e.fila - 1}.${e.campo}` as FieldPath<PatrullaExternaInput>;
          setError(ruta, { message: e.message });
          setFocus(ruta);
          toast.error(`Fila ${e.fila}: ${e.message}`);
        } else if (e.campo === 'nombre' || e.campo === 'grupo_scout_id') {
          setError(e.campo, { message: e.message });
          toast.error(e.message);
        } else {
          toast.error(e.fila ? `Fila ${e.fila}: ${e.message}` : e.message);
        }
      }
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-6xl max-h-[90vh] overflow-y-auto pb-0"
        // Foco inicial en el primer campo del formulario (Grupo Scout)
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById('patrulla-grupo')?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tent className="h-5 w-5 text-blue-600" />
            {esEdicion ? 'Editar patrulla' : 'Registrar patrulla'}
          </DialogTitle>
          <DialogDescription>
            Datos de la patrulla y sus integrantes. Se guarda todo junto.{' '}
            <span className="whitespace-nowrap">Los campos con * son obligatorios.</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={guardar(false)} className="space-y-5" noValidate autoComplete="off">
          {/* Cabecera */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="patrulla-grupo">Grupo Scout *</Label>
              <Controller
                control={control}
                name="grupo_scout_id"
                render={({ field }) => (
                  <ComboboxGrupoScout
                    id="patrulla-grupo"
                    grupos={grupos}
                    loading={cargandoGrupos}
                    value={field.value}
                    onChange={field.onChange}
                    onGrupoCreado={recargarGrupos}
                    invalid={!!errors.grupo_scout_id}
                  />
                )}
              />
              <CampoError mensaje={errors.grupo_scout_id?.message} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="patrulla-nombre">Patrulla *</Label>
              <Input id="patrulla-nombre" maxLength={100} placeholder="Ej. Cóndores" {...register('nombre')} />
              <CampoError mensaje={errors.nombre?.message} />
            </div>
          </div>

          {/* Integrantes */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="font-medium">
                Integrantes <span className="text-muted-foreground">({cantidad})</span>
              </h3>
              {/* Referencia siempre visible; se resalta si queda fuera de rango (no bloquea) */}
              <p className={`text-xs flex items-center gap-1 ${fueraDeRango ? 'text-amber-600' : 'text-muted-foreground'}`}>
                {fueraDeRango && <AlertTriangle className="h-3.5 w-3.5" />}
                Sugerido: {INTEGRANTES_SUGERIDOS.min} a {INTEGRANTES_SUGERIDOS.max} integrantes
                {fueraDeRango && ' · puedes guardarla igual'}
              </p>
            </div>

            {/* Encabezado de la tabla (solo escritorio) */}
            <div
              className={`hidden md:grid ${GRILLA_FILA} gap-2 px-1 pb-1 border-b text-xs font-medium text-muted-foreground`}
              aria-hidden="true"
            >
              <span>#</span>
              {COLUMNAS.map((c) => (
                <span key={c.campo} className="truncate" title={c.label}>
                  {c.label}{c.obligatorio && ' *'}
                </span>
              ))}
              <span />
            </div>

            {fields.map((field, index) => (
              <div
                key={field.id}
                role="group"
                aria-label={`Integrante ${index + 1}`}
                className={`grid grid-cols-2 ${GRILLA_FILA} gap-2 items-start rounded-md border p-3 md:rounded-none md:border-0 md:border-b md:px-1 md:py-1.5`}
              >
                {/* # (en celular: primera línea, junto a la papelera) */}
                <span className="order-first md:order-none text-sm font-medium text-muted-foreground md:pt-2">
                  #{index + 1}
                </span>

                {COLUMNAS.map(({ campo, label, obligatorio, anchoCompletoMovil, props }, c) => {
                  const id = `int-${index}-${campo}`;
                  const error = errors.integrantes?.[index]?.[campo]?.message;
                  const { className: claseExtra = '', ...inputProps } = props ?? {};
                  return (
                    <div key={campo} className={`space-y-1 min-w-0 ${anchoCompletoMovil ? 'col-span-2 md:col-span-1' : ''}`}>
                      {/* En escritorio la etiqueta visible está en el encabezado; aquí queda para lectores de pantalla */}
                      <Label htmlFor={id} className="text-xs md:sr-only">
                        {label}{obligatorio && ' *'}
                      </Label>
                      <Input
                        id={id}
                        aria-invalid={!!error}
                        className={`h-9 ${claseExtra}`}
                        {...inputProps}
                        {...register(`integrantes.${index}.${campo}`)}
                        onKeyDown={(e) => onKeyDownFila(e, index, c === COLUMNAS.length - 1)}
                        onPaste={onPasteCelda}
                      />
                      <CampoError mensaje={error} />
                    </div>
                  );
                })}

                {/* Papelera al final de SU fila (en celular: arriba a la derecha) */}
                <div className="order-first md:order-none flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-red-500 hover:text-red-700 hover:bg-red-50 h-9 w-9 p-0"
                    onClick={() => quitarFila(index)}
                    title="Quitar integrante"
                    aria-label={`Quitar integrante ${index + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="button" variant="outline" onClick={agregarFila}>
                <Plus className="h-4 w-4 mr-2" />
                Agregar integrante
              </Button>
              <Button type="button" variant="outline" onClick={() => setImportar({ abierto: true, texto: '' })}>
                <ClipboardPaste className="h-4 w-4 mr-2" />
                Importar / pegar tabla
              </Button>
              <p className="text-xs text-muted-foreground">
                Tip: pega un cuadro (Excel, PDF…) en cualquier celda para importar varios. Enter en "Número de
                Contacto" de la última fila agrega otra.
              </p>
            </div>
            {eliminarIds.length > 0 && (
              <p className="text-xs text-amber-600">
                Al guardar se eliminarán {eliminarIds.length} integrante(s) quitado(s).
              </p>
            )}
          </div>

          {/* Pie fijo: las acciones siempre visibles aunque haya muchos integrantes */}
          <div className="sticky bottom-0 -mx-6 px-6 py-4 bg-background border-t flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancelar
            </Button>
            {!esEdicion && (
              <Button type="button" variant="secondary" onClick={guardar(true)} disabled={isSubmitting}>
                Guardar y registrar otra patrulla
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      </DialogContent>
      <ImportarIntegrantesDialog
        open={importar.abierto}
        onOpenChange={(abierto) => setImportar((s) => ({ ...s, abierto }))}
        textoInicial={importar.texto}
        onImportar={agregarImportados}
      />
    </Dialog>
  );
};

export default PatrullaExternaDialog;
