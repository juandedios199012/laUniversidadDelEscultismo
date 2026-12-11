/**
 * Datos de un STAFF EXTERNO (p. ej. jefe de juego de otro grupo) dentro de
 * "Agregar staff". El rol y las responsabilidades se piden en el paso
 * siguiente, el mismo que para el staff del grupo (DRY).
 */
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  staffExternoSchema,
  type StaffExternoData,
  type StaffExternoInput,
} from '@/schemas/participanteExternoSchema';
import { ParticipantesExternosService, etiquetaGrupo, type GrupoScoutOpcion } from '@/services/participantesExternosService';
import { ComboboxGrupoScout } from './ComboboxGrupoScout';
import { CampoError } from './CampoError';

const VACIO: StaffExternoInput = { nombres: '', apellidos: '', celular: '', numero_documento: '', correo: '', codigo_asociado: '', grupo_scout_id: '' };

interface Props {
  /** Datos ya cargados (al volver desde el paso de rol). */
  valoresIniciales?: StaffExternoInput;
  /** Error de un campo devuelto por el servidor. */
  errorServidor?: { campo: string; mensaje: string } | null;
  onVolver: () => void;
  /** Texto del botón de volver (por defecto, volver a la lista del grupo). */
  textoVolver?: string;
  onContinuar: (datos: StaffExternoData, entrada: StaffExternoInput, etiquetaGrupoSel: string) => void;
}

export function StaffExternoForm({ valoresIniciales, errorServidor, onVolver, textoVolver = '← Volver a la lista', onContinuar }: Props) {
  const [grupos, setGrupos] = useState<GrupoScoutOpcion[]>([]);
  const [cargandoGrupos, setCargandoGrupos] = useState(true);

  const {
    register,
    control,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<StaffExternoInput, unknown, StaffExternoData>({
    resolver: zodResolver(staffExternoSchema),
    defaultValues: valoresIniciales ?? VACIO,
  });

  const cargarGrupos = useCallback(async () => {
    setCargandoGrupos(true);
    try {
      setGrupos(await ParticipantesExternosService.listarGrupos());
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCargandoGrupos(false);
    }
  }, []);

  useEffect(() => {
    cargarGrupos();
  }, [cargarGrupos]);

  // Error del servidor junto a su campo (UX)
  useEffect(() => {
    if (errorServidor?.campo && errorServidor.campo in VACIO) {
      setError(errorServidor.campo as keyof StaffExternoInput, { message: errorServidor.mensaje });
    }
  }, [errorServidor, setError]);

  const continuar = handleSubmit((datos) => {
    const grupo = grupos.find((g) => g.id === datos.grupo_scout_id);
    onContinuar(datos, getValues(), grupo ? etiquetaGrupo(grupo) : '');
  });

  return (
    <form onSubmit={continuar} className="space-y-3" noValidate autoComplete="off">
      <p className="text-sm text-muted-foreground">
        Para personas que no son del grupo (p. ej. jefes de juego de otros grupos). Los campos con * son obligatorios.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="sx-nombres">Nombres *</Label>
          <Input id="sx-nombres" maxLength={100} autoFocus aria-invalid={!!errors.nombres} {...register('nombres')} />
          <CampoError mensaje={errors.nombres?.message} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sx-apellidos">Apellidos *</Label>
          <Input id="sx-apellidos" maxLength={100} aria-invalid={!!errors.apellidos} {...register('apellidos')} />
          <CampoError mensaje={errors.apellidos?.message} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sx-celular">Celular *</Label>
          <Input id="sx-celular" type="tel" inputMode="tel" maxLength={20} placeholder="Ej. 987 654 321"
            aria-invalid={!!errors.celular} {...register('celular')} />
          <CampoError mensaje={errors.celular?.message} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sx-doc">DNI / CE</Label>
          <Input id="sx-doc" inputMode="numeric" maxLength={12} placeholder="Opcional"
            aria-invalid={!!errors.numero_documento} {...register('numero_documento')} />
          <CampoError mensaje={errors.numero_documento?.message} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sx-correo">Correo</Label>
          <Input id="sx-correo" type="email" maxLength={100} placeholder="Opcional"
            aria-invalid={!!errors.correo} {...register('correo')} />
          <CampoError mensaje={errors.correo?.message} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sx-codigo">Cód. Asociado</Label>
          <Input id="sx-codigo" maxLength={20} placeholder="Opcional" className="uppercase"
            aria-invalid={!!errors.codigo_asociado} {...register('codigo_asociado')} />
          <CampoError mensaje={errors.codigo_asociado?.message} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="sx-grupo">Grupo Scout *</Label>
          <Controller
            control={control}
            name="grupo_scout_id"
            render={({ field }) => (
              <ComboboxGrupoScout
                id="sx-grupo"
                grupos={grupos}
                loading={cargandoGrupos}
                value={field.value}
                onChange={field.onChange}
                onGrupoCreado={cargarGrupos}
                invalid={!!errors.grupo_scout_id}
              />
            )}
          />
          <CampoError mensaje={errors.grupo_scout_id?.message} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Si ingresas el DNI y la persona ya está registrada, se reutiliza (sin duplicar).
      </p>
      <div className="flex justify-between pt-1">
        <Button type="button" variant="ghost" onClick={onVolver}>
          {textoVolver}
        </Button>
        <Button type="submit">Continuar</Button>
      </div>
    </form>
  );
}
