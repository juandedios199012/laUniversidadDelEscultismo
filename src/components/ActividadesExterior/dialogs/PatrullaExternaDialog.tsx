/**
 * Registro / edición de una patrulla externa con sus integrantes, en un solo
 * paso (cabecera + detalle, como el Google Form). Se guarda todo o nada.
 */
import React, { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertTriangle, Plus, Tent, Trash2 } from 'lucide-react';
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

type IntegranteInput = PatrullaExternaInput['integrantes'][number];

const INTEGRANTE_VACIO: IntegranteInput = {
  nombres: '',
  apellidos: '',
  dni: '',
  edad: '',
  codigo_asociado: '',
  contacto_emergencia: '',
  contacto_telefono: '',
};

/** Columnas de cada integrante (orden = orden de tabulación). */
const COLUMNAS: { campo: keyof IntegranteInput; label: string; props?: React.InputHTMLAttributes<HTMLInputElement> }[] = [
  { campo: 'nombres', label: 'Nombres *', props: { maxLength: 100 } },
  { campo: 'apellidos', label: 'Apellidos *', props: { maxLength: 100 } },
  { campo: 'dni', label: 'DNI *', props: { maxLength: 8, inputMode: 'numeric' } },
  { campo: 'edad', label: 'Edad *', props: { type: 'number', inputMode: 'numeric', min: 5, max: 25 } },
  { campo: 'codigo_asociado', label: 'Código Asociado', props: { maxLength: 20, className: 'uppercase' } },
  { campo: 'contacto_emergencia', label: 'Contacto Emergencia *', props: { maxLength: 100 } },
  { campo: 'contacto_telefono', label: 'Número de Contacto *', props: { maxLength: 20, type: 'tel', inputMode: 'tel' } },
];

const aIntegrante = (p: ParticipanteExterno): IntegranteInput => ({
  id: p.id,
  nombres: p.nombres,
  apellidos: p.apellidos,
  dni: p.dni,
  edad: p.edad,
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

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PatrullaExternaInput, unknown, PatrullaExternaData>({
    resolver: zodResolver(patrullaExternaSchema),
    defaultValues: { grupo_scout_id: '', nombre: '', integrantes: [INTEGRANTE_VACIO, INTEGRANTE_VACIO] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'integrantes' });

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
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tent className="h-5 w-5 text-blue-600" />
            {esEdicion ? 'Editar patrulla' : 'Registrar patrulla'}
          </DialogTitle>
          <DialogDescription>
            Datos de la patrulla y sus integrantes. Se guarda todo junto.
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
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">
                Integrantes <span className="text-muted-foreground">({cantidad})</span>
              </h3>
              {fueraDeRango && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Una patrulla suele tener de {INTEGRANTES_SUGERIDOS.min} a {INTEGRANTES_SUGERIDOS.max} integrantes. Puedes guardarla igual.
                </p>
              )}
            </div>

            {fields.map((field, index) => (
              <fieldset key={field.id} className="rounded-md border p-3" aria-label={`Integrante ${index + 1}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-muted-foreground">#{index + 1}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-red-500 hover:text-red-700 hover:bg-red-50 h-7"
                    onClick={() => quitarFila(index)}
                    title="Quitar integrante"
                    aria-label={`Quitar integrante ${index + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
                  {COLUMNAS.map(({ campo, label, props }, c) => {
                    const id = `int-${index}-${campo}`;
                    const error = errors.integrantes?.[index]?.[campo]?.message;
                    const { className: claseExtra = '', ...inputProps } = props ?? {};
                    return (
                      <div key={campo} className="space-y-1">
                        <Label htmlFor={id} className="text-xs">{label}</Label>
                        <Input
                          id={id}
                          aria-invalid={!!error}
                          className={`h-9 ${claseExtra}`}
                          {...inputProps}
                          {...register(`integrantes.${index}.${campo}`)}
                          onKeyDown={(e) => onKeyDownFila(e, index, c === COLUMNAS.length - 1)}
                        />
                        <CampoError mensaje={error} />
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <Button type="button" variant="outline" onClick={agregarFila}>
              <Plus className="h-4 w-4 mr-2" />
              Agregar integrante
            </Button>
            <p className="text-xs text-muted-foreground">
              Tip: Enter en "Número de Contacto" de la última fila agrega otra.
            </p>
            {eliminarIds.length > 0 && (
              <p className="text-xs text-amber-600">
                Al guardar se eliminarán {eliminarIds.length} integrante(s) quitado(s).
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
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
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PatrullaExternaDialog;
