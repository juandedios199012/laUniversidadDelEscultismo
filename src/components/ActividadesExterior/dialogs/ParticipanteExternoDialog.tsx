/**
 * Registro / edición manual de un participante externo.
 * "Guardar y registrar otro" mantiene el diálogo abierto para cargar
 * muchos registros seguidos con el teclado.
 */
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { UserPlus, Edit } from 'lucide-react';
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
  participanteExternoSchema,
  EDAD_MIN,
  EDAD_MAX,
  type ParticipanteExternoInput,
  type ParticipanteExternoData,
} from '@/schemas/participanteExternoSchema';
import {
  ParticipantesExternosService,
  ParticipanteExternoError,
  type ParticipanteExterno,
  type CodigoErrorParticipanteExterno,
} from '@/services/participantesExternosService';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actividadId: string;
  /** null = registrar nuevo */
  participante: ParticipanteExterno | null;
  onSaved: () => void;
}

const VACIO: ParticipanteExternoInput = {
  nombres: '',
  apellidos: '',
  dni: '',
  edad: '',
  codigo_asociado: '',
  contacto_emergencia: '',
  contacto_telefono: '',
};

/** Errores de negocio del servidor que se muestran junto a su campo (UX). */
const CAMPO_POR_ERROR: Partial<Record<CodigoErrorParticipanteExterno, keyof ParticipanteExternoInput>> = {
  DNI_DUPLICADO: 'dni',
  DNI_ES_SCOUT: 'dni',
  COD_DUPLICADO: 'codigo_asociado',
  COD_ES_SCOUT: 'codigo_asociado',
};

const ParticipanteExternoDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  actividadId,
  participante,
  onSaved,
}) => {
  const esEdicion = participante !== null;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ParticipanteExternoInput, unknown, ParticipanteExternoData>({
    resolver: zodResolver(participanteExternoSchema),
    defaultValues: VACIO,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      participante
        ? {
            nombres: participante.nombres,
            apellidos: participante.apellidos,
            dni: participante.dni,
            edad: participante.edad,
            codigo_asociado: participante.codigo_asociado ?? '',
            contacto_emergencia: participante.contacto_emergencia ?? '',
            contacto_telefono: participante.contacto_telefono ?? '',
          }
        : VACIO,
    );
  }, [open, participante, reset]);

  const guardar = (registrarOtro: boolean) =>
    handleSubmit(async (datos) => {
      try {
        await ParticipantesExternosService.guardar(actividadId, datos, participante?.id);
        toast.success(esEdicion ? 'Participante actualizado' : `${datos.nombres} ${datos.apellidos} registrado`);
        onSaved();
        if (registrarOtro) {
          reset(VACIO);
          setFocus('nombres');
        } else {
          onOpenChange(false);
        }
      } catch (err) {
        const e = err as ParticipanteExternoError;
        const campo = e.code ? CAMPO_POR_ERROR[e.code] : undefined;
        if (campo) {
          setError(campo, { message: e.message });
          setFocus(campo);
        } else {
          toast.error(e.message || 'No se pudo guardar el participante');
        }
      }
    });

  const campoError = (msg?: string) =>
    msg ? <p className="text-xs text-red-600" role="alert">{msg}</p> : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {esEdicion ? <Edit className="h-5 w-5 text-blue-600" /> : <UserPlus className="h-5 w-5 text-blue-600" />}
            {esEdicion ? 'Editar participante externo' : 'Registrar participante externo'}
          </DialogTitle>
          <DialogDescription>
            Para niños que no pertenecen al grupo. Los scouts del grupo se inscriben con "Inscribir Scouts".
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={guardar(false)} className="space-y-4" noValidate autoComplete="off">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="pext-nombres">Nombres *</Label>
              <Input id="pext-nombres" maxLength={100} autoFocus aria-invalid={!!errors.nombres} {...register('nombres')} />
              {campoError(errors.nombres?.message)}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pext-apellidos">Apellidos *</Label>
              <Input id="pext-apellidos" maxLength={100} aria-invalid={!!errors.apellidos} {...register('apellidos')} />
              {campoError(errors.apellidos?.message)}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pext-dni">DNI *</Label>
              <Input
                id="pext-dni"
                inputMode="numeric"
                maxLength={8}
                placeholder="8 dígitos"
                aria-invalid={!!errors.dni}
                {...register('dni')}
              />
              {campoError(errors.dni?.message)}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pext-edad">Edad *</Label>
              <Input
                id="pext-edad"
                type="number"
                inputMode="numeric"
                min={EDAD_MIN}
                max={EDAD_MAX}
                aria-invalid={!!errors.edad}
                {...register('edad')}
              />
              {campoError(errors.edad?.message)}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pext-codigo">Código Asociado</Label>
              <Input
                id="pext-codigo"
                maxLength={20}
                placeholder="Opcional"
                className="uppercase"
                aria-invalid={!!errors.codigo_asociado}
                {...register('codigo_asociado')}
              />
              {campoError(errors.codigo_asociado?.message)}
            </div>
          </div>

          <fieldset className="rounded-md border p-3 space-y-3">
            <legend className="px-1 text-sm font-medium">Contacto de emergencia</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="pext-contacto">Nombre *</Label>
                <Input
                  id="pext-contacto"
                  maxLength={100}
                  placeholder="Ej. Rosa Pérez (mamá)"
                  aria-invalid={!!errors.contacto_emergencia}
                  {...register('contacto_emergencia')}
                />
                {campoError(errors.contacto_emergencia?.message)}
              </div>
              <div className="space-y-1">
                <Label htmlFor="pext-telefono">Número de Contacto *</Label>
                <Input
                  id="pext-telefono"
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  placeholder="Ej. 987 654 321"
                  aria-invalid={!!errors.contacto_telefono}
                  {...register('contacto_telefono')}
                />
                {campoError(errors.contacto_telefono?.message)}
              </div>
            </div>
          </fieldset>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancelar
            </Button>
            {!esEdicion && (
              <Button type="button" variant="secondary" onClick={guardar(true)} disabled={isSubmitting}>
                Guardar y registrar otro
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

export default ParticipanteExternoDialog;
