/**
 * Alta rápida de un Grupo Scout externo desde "buscar o crear".
 * Pide los campos obligatorios del módulo Grupo Scout (la fecha de
 * fundación es opcional para grupos externos y se completa en ese módulo).
 */
import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Flag } from 'lucide-react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  grupoScoutExternoSchema,
  REGIONES_PERU,
  type GrupoScoutExternoData,
  type GrupoScoutExternoInput,
} from '@/schemas/participanteExternoSchema';
import { ParticipantesExternosService, ParticipanteExternoError } from '@/services/participantesExternosService';
import { CampoError } from '../components/CampoError';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Texto que el usuario escribió en el buscador (se usa como nombre). */
  nombreInicial: string;
  onCreado: (grupoId: string) => void;
}

const GrupoScoutExternoDialog: React.FC<Props> = ({ open, onOpenChange, nombreInicial, onCreado }) => {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GrupoScoutExternoInput, unknown, GrupoScoutExternoData>({
    resolver: zodResolver(grupoScoutExternoSchema),
  });

  useEffect(() => {
    if (open) {
      reset({ nombre: nombreInicial, numeral: '', localidad: '', region: undefined as unknown as GrupoScoutExternoInput['region'] });
    }
  }, [open, nombreInicial, reset]);

  const onSubmit = handleSubmit(async (datos) => {
    try {
      const { id, existente } = await ParticipantesExternosService.crearGrupoExterno(datos);
      toast.success(existente ? 'Ese grupo ya existía: se seleccionó' : 'Grupo Scout creado');
      onCreado(id);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as ParticipanteExternoError).message);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-blue-600" />
            Nuevo Grupo Scout
          </DialogTitle>
          <DialogDescription>
            Se registra como grupo externo. Los demás datos (fecha de fundación, etc.) se completan luego en el módulo Grupo Scout.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.stopPropagation(); // no enviar el formulario de la patrulla
            onSubmit(e);
          }}
          className="space-y-4"
          noValidate
          autoComplete="off"
        >
          <div className="space-y-1">
            <Label htmlFor="grupo-nombre">Nombre *</Label>
            <Input id="grupo-nombre" maxLength={150} placeholder="Ej. Grupo Scout Santa Rosa" {...register('nombre')} />
            <CampoError mensaje={errors.nombre?.message} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="grupo-region">Región *</Label>
              <Controller
                control={control}
                name="region"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="grupo-region" aria-invalid={!!errors.region}>
                      <SelectValue placeholder="Selecciona" />
                    </SelectTrigger>
                    <SelectContent>
                      {REGIONES_PERU.map((r) => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <CampoError mensaje={errors.region?.message} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grupo-numeral">Numeral *</Label>
              <Input id="grupo-numeral" maxLength={10} placeholder="Ej. 12" {...register('numeral')} />
              <CampoError mensaje={errors.numeral?.message} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="grupo-localidad">Localidad *</Label>
            <Input id="grupo-localidad" maxLength={100} placeholder="Ej. San Juan de Lurigancho" {...register('localidad')} />
            <CampoError mensaje={errors.localidad?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando…' : 'Crear grupo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default GrupoScoutExternoDialog;
