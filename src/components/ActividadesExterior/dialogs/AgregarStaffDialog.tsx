/**
 * Dialog para agregar o EDITAR Staff de la actividad
 * UX: búsqueda de dirigentes/scouts del grupo, o registro de STAFF EXTERNO
 * (personas de otros grupos, p. ej. jefes de juego). Ambos terminan en el
 * mismo paso de rol, responsabilidades y confirmación.
 * Con `staff` abre en modo edición: rol/responsabilidades/confirmado y, si es
 * externo, sus datos personales (mismo formulario que al registrarlo).
 */

import React, { useState, useEffect } from 'react';
import { User, Search, Check, AlertCircle } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  ActividadesExteriorService,
  DirigentDisponible,
  RolStaff,
  StaffActividad,
} from '@/services/actividadesExteriorService';
import { coincideBusqueda } from '@/utils/textoBusqueda';
import { toast } from 'sonner';
import { UserPlus } from 'lucide-react';
import { StaffExternoForm } from '../components/StaffExternoForm';
import type { StaffExternoData, StaffExternoInput } from '@/schemas/participanteExternoSchema';

interface AgregarStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actividadId: string;
  onSuccess: () => void;
  /** Si se indica, el diálogo edita este registro en lugar de agregar uno. */
  staff?: StaffActividad | null;
}

const AgregarStaffDialog: React.FC<AgregarStaffDialogProps> = ({
  open,
  onOpenChange,
  actividadId,
  onSuccess,
  staff,
}) => {
  const editando = !!staff;
  const [step, setStep] = useState<1 | 'externo' | 2>(1);
  // Staff externo: datos validados, lo escrito (para volver a editar) y error del servidor
  const [externo, setExterno] = useState<{ datos: StaffExternoData; entrada: StaffExternoInput } | null>(null);
  const [errorExterno, setErrorExterno] = useState<{ campo: string; mensaje: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [dirigentes, setDirigentes] = useState<DirigentDisponible[]>([]);
  const [rolesStaff, setRolesStaff] = useState<RolStaff[]>([]);
  
  // Datos del formulario
  const [personaSeleccionada, setPersonaSeleccionada] = useState<DirigentDisponible | null>(null);
  const [rol, setRol] = useState('');
  const [responsabilidades, setResponsabilidades] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  
  // Validación onBlur
  const [touched, setTouched] = useState({ rol: false });
  const [errors, setErrors] = useState({ rol: '' });

  useEffect(() => {
    if (!open) return;
    resetForm();
    cargarRolesStaff();
    if (staff) cargarStaff(staff);
    else cargarDirigentes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, actividadId, staff?.id]);

  /** Modo edición: precarga el registro (y los datos personales si es externo). */
  const cargarStaff = async (s: StaffActividad) => {
    try {
      setLoading(true);
      const d = await ActividadesExteriorService.obtenerStaff(s.id);
      setRol(d.rol);
      setResponsabilidades(d.responsabilidades);
      setConfirmado(d.confirmado);
      if (d.es_externo) {
        const entrada: StaffExternoInput = {
          nombres: d.nombres,
          apellidos: d.apellidos,
          celular: d.celular,
          numero_documento: d.numero_documento,
          correo: d.correo,
          codigo_asociado: d.codigo_asociado,
          grupo_scout_id: d.grupo_scout_id,
        };
        setExterno({
          entrada,
          datos: {
            ...entrada,
            numero_documento: d.numero_documento || undefined,
            correo: d.correo || undefined,
            codigo_asociado: d.codigo_asociado || undefined,
          },
        });
      }
      setPersonaSeleccionada({
        id: d.persona_id,
        nombre: s.nombre,
        es_dirigente: false,
        cargo: d.es_externo ? `Externo · ${s.grupo_scout_nombre ?? ''}` : 'Miembro del grupo',
        ya_asignado: true,
      });
      setStep(2);
    } catch (error: any) {
      toast.error(error.message || 'No se pudo cargar el staff');
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  const cargarRolesStaff = async () => {
    try {
      const roles = await ActividadesExteriorService.obtenerRolesStaff();
      setRolesStaff(roles);
    } catch (error) {
      console.error('Error cargando roles:', error);
    }
  };

  const resetForm = () => {
    setStep(1);
    setExterno(null);
    setErrorExterno(null);
    setBusqueda('');
    setPersonaSeleccionada(null);
    setRol('');
    setResponsabilidades('');
    setConfirmado(false);
    setTouched({ rol: false });
    setErrors({ rol: '' });
  };

  const cargarDirigentes = async () => {
    try {
      setLoading(true);
      const data = await ActividadesExteriorService.listarDirigentesDisponibles(actividadId);
      setDirigentes(data);
    } catch (error) {
      console.error('Error cargando dirigentes:', error);
      toast.error('Error al cargar dirigentes disponibles');
    } finally {
      setLoading(false);
    }
  };

  const validateRol = (value: string) => {
    if (!value) {
      setErrors(prev => ({ ...prev, rol: 'Selecciona un rol' }));
      return false;
    }
    setErrors(prev => ({ ...prev, rol: '' }));
    return true;
  };

  const dirigentesDisponibles = dirigentes.filter(d =>
    !d.ya_asignado && coincideBusqueda(busqueda, d.nombre, d.cargo)
  );

  const handleSelectPersona = (persona: DirigentDisponible) => {
    setExterno(null);
    setPersonaSeleccionada(persona);
    setStep(2);
  };

  const handleContinuarExterno = (datos: StaffExternoData, entrada: StaffExternoInput, grupo: string) => {
    setExterno({ datos, entrada });
    setErrorExterno(null);
    // Persona "provisoria" para mostrar en el paso de rol (aún no existe en la BD)
    setPersonaSeleccionada({
      id: '',
      nombre: `${datos.nombres} ${datos.apellidos}`,
      es_dirigente: false,
      cargo: grupo ? `Externo · ${grupo}` : 'Externo',
      ya_asignado: false,
    });
    setStep(2);
  };

  const handleGuardar = async () => {
    setTouched({ rol: true });
    
    if (!personaSeleccionada || !validateRol(rol)) {
      return;
    }

    try {
      setGuardando(true);
      if (staff) {
        await ActividadesExteriorService.actualizarStaff(staff.id, {
          rol,
          responsabilidades,
          confirmado,
          ...(externo && {
            ...externo.datos,
            // vacío = borrar el dato opcional
            numero_documento: externo.datos.numero_documento ?? '',
            correo: externo.datos.correo ?? '',
            codigo_asociado: externo.datos.codigo_asociado ?? '',
          }),
        });
        toast.success(`${personaSeleccionada.nombre} actualizado`);
      } else if (externo) {
        const { staff_id, reutilizada } = await ActividadesExteriorService.agregarStaffExterno(actividadId, {
          ...externo.datos,
          rol,
          responsabilidades: responsabilidades || undefined,
        });
        // El alta de externos (migración 190) no recibe "confirmado"
        if (confirmado) await ActividadesExteriorService.actualizarStaff(staff_id, { confirmado });
        toast.success(
          `${personaSeleccionada.nombre} agregado al staff${reutilizada ? ' (ya estaba registrado: se reutilizó)' : ''}`,
        );
      } else {
        await ActividadesExteriorService.agregarStaff(actividadId, {
          persona_id: personaSeleccionada.id,
          rol,
          responsabilidades: responsabilidades || undefined,
          confirmado,
        });
        toast.success(`${personaSeleccionada.nombre} agregado al staff`);
      }
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      // Error en un dato del externo: volver a su formulario y marcar el campo
      if (externo && error?.campo && error.campo !== 'rol') {
        setErrorExterno({ campo: error.campo, mensaje: error.message });
        setStep('externo');
        return;
      }
      toast.error(error.message || (staff ? 'Error al actualizar staff' : 'Error al agregar staff'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            {editando
              ? 'Editar staff'
              : step === 1 ? 'Seleccionar Persona' : step === 'externo' ? 'Staff externo' : 'Asignar Rol'}
          </DialogTitle>
          <DialogDescription>
            {editando
              ? step === 'externo'
                ? 'Corrige los datos personales del staff externo'
                : `Actualiza el rol y las responsabilidades de ${personaSeleccionada?.nombre ?? ''}`
              : step === 1
              ? 'Busca y selecciona un dirigente, colaborador o scout para agregar al staff'
              : step === 'externo'
                ? 'Registra a una persona de otro grupo'
                : `Asigna rol y responsabilidades a ${personaSeleccionada?.nombre}`
            }
          </DialogDescription>
        </DialogHeader>

        {editando && loading && (
          <div className="flex items-center justify-center py-10">
            <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        )}

        {/* Step indicator */}
        {!editando && (
        <div className="flex items-center gap-2 mb-4">
          <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
            'bg-primary text-primary-foreground'
          }`}>
            1
          </div>
          <div className={`flex-1 h-1 rounded ${step === 2 ? 'bg-primary' : 'bg-muted'}`} />
          <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
            step === 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
          }`}>
            2
          </div>
        </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            {/* Búsqueda */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, apellido o cargo..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Lista de dirigentes */}
            <ScrollArea className="h-[300px] rounded-md border p-2">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : dirigentesDisponibles.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <User className="h-12 w-12 mb-2 opacity-50" />
                  <p>{busqueda.trim() ? 'Nadie coincide con la búsqueda' : 'No hay personas disponibles'}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {dirigentesDisponibles.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => handleSelectPersona(d)}
                      className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted/80 transition-colors text-left"
                    >
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{d.nombre}</p>
                        {d.cargo && (
                          <p className="text-sm text-muted-foreground">{d.cargo}</p>
                        )}
                      </div>
                      {d.es_dirigente ? (
                        <Badge variant="secondary">Dirigente</Badge>
                      ) : d.tipo === 'colaborador' ? (
                        <Badge variant="outline">Colaborador</Badge>
                      ) : null}
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
            <Button type="button" variant="outline" className="w-full" onClick={() => setStep('externo')}>
              <UserPlus className="h-4 w-4 mr-2" />
              ¿No está en la lista? Registrar staff externo
            </Button>
          </div>
        )}

        {step === 'externo' && (
          <StaffExternoForm
            valoresIniciales={externo?.entrada}
            errorServidor={errorExterno}
            onVolver={() => setStep(editando ? 2 : 1)}
            textoVolver={editando ? '← Volver' : undefined}
            onContinuar={handleContinuarExterno}
          />
        )}

        {step === 2 && personaSeleccionada && !(editando && loading) && (
          <div className="space-y-4">
            {/* Persona seleccionada */}
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-medium">{personaSeleccionada.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {personaSeleccionada.cargo || 'Sin cargo asignado'}
                </p>
              </div>
              {(!editando || externo) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep(externo ? 'externo' : 1)}
                >
                  {editando ? 'Editar datos' : 'Cambiar'}
                </Button>
              )}
            </div>

            {/* Rol */}
            <div className="space-y-2">
              <Label htmlFor="rol">
                Rol en la actividad <span className="text-destructive">*</span>
              </Label>
              <Select 
                value={rol} 
                onValueChange={(v) => {
                  setRol(v);
                  if (touched.rol) validateRol(v);
                }}
              >
                <SelectTrigger 
                  id="rol"
                  onBlur={() => {
                    setTouched(prev => ({ ...prev, rol: true }));
                    validateRol(rol);
                  }}
                  className={errors.rol ? 'border-destructive' : ''}
                >
                  <SelectValue placeholder="Selecciona un rol" />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-[300px]">
                  {rolesStaff.map((r) => (
                    <SelectItem key={r.codigo} value={r.codigo}>
                      {r.icono} {r.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.rol && touched.rol && (
                <p className="text-sm text-destructive flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {errors.rol}
                </p>
              )}
            </div>

            {/* Responsabilidades */}
            <div className="space-y-2">
              <Label htmlFor="responsabilidades">Responsabilidades específicas</Label>
              <Textarea
                id="responsabilidades"
                placeholder="Ej: Coordinar actividades de la mañana, revisar materiales..."
                value={responsabilidades}
                onChange={(e) => setResponsabilidades(e.target.value)}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                Opcional. Describe las tareas específicas asignadas.
              </p>
            </div>

            {/* Confirmación */}
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={confirmado} onCheckedChange={(v) => setConfirmado(v === true)} />
              Confirmó su participación
            </label>
          </div>
        )}

        <DialogFooter className="gap-2">
          {step === 2 && !editando && (
            <Button variant="outline" onClick={() => setStep(externo ? 'externo' : 1)}>
              Atrás
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {step === 2 && (
            <Button onClick={handleGuardar} disabled={guardando || !rol}>
              {guardando ? (
                <>
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  {editando ? 'Guardar cambios' : 'Agregar al Staff'}
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AgregarStaffDialog;
