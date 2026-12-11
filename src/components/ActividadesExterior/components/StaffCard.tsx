/**
 * Staff de la actividad: listado con búsqueda (nombre, apellido, grupo scout
 * o rol), filtro por grupo de origen y acciones de editar / eliminar.
 * El alta y la edición usan el mismo diálogo (AgregarStaffDialog).
 */
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, Pencil, Plus, Search, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ActividadesExteriorService,
  type RolStaff,
  type StaffActividad,
} from '@/services/actividadesExteriorService';
import { coincideBusqueda } from '@/utils/textoBusqueda';
import AgregarStaffDialog from '../dialogs/AgregarStaffDialog';

const TODOS = '__todos__';
const PROPIO = '__propio__';
/** A partir de cuántos registros se muestran búsqueda y filtro. */
const MIN_PARA_BUSCAR = 4;

interface Props {
  actividadId: string;
  staff: StaffActividad[];
  onCambio: () => void;
}

export function StaffCard({ actividadId, staff, onCambio }: Props) {
  const [dialogo, setDialogo] = useState<{ abierto: boolean; staff: StaffActividad | null }>({ abierto: false, staff: null });
  const [busqueda, setBusqueda] = useState('');
  const [filtroGrupo, setFiltroGrupo] = useState(TODOS);
  const [roles, setRoles] = useState<RolStaff[]>([]);

  useEffect(() => {
    ActividadesExteriorService.obtenerRolesStaff().then(setRoles).catch(() => setRoles([]));
  }, []);

  const nombreRol = (codigo: string) => roles.find((r) => r.codigo === codigo)?.nombre ?? codigo;

  // Grupos de origen presentes en el staff (para el filtro)
  const grupos = useMemo(() => {
    const m = new Map<string, string>();
    staff.forEach((s) => s.grupo_scout_id && m.set(s.grupo_scout_id, s.grupo_scout_nombre ?? 'Sin nombre'));
    return [...m].sort((a, b) => a[1].localeCompare(b[1]));
  }, [staff]);

  const filtrados = staff.filter((s) => {
    if (filtroGrupo === PROPIO && s.grupo_scout_id) return false;
    if (filtroGrupo !== TODOS && filtroGrupo !== PROPIO && s.grupo_scout_id !== filtroGrupo) return false;
    return coincideBusqueda(busqueda, s.nombre, s.grupo_scout_nombre ?? 'grupo propio', nombreRol(s.rol), s.dni, s.codigo_asociado);
  });

  const hayFiltro = busqueda.trim() !== '' || filtroGrupo !== TODOS;
  const confirmados = staff.filter((s) => s.confirmado).length;

  const eliminar = async (s: StaffActividad) => {
    if (!confirm(`¿Eliminar a ${s.nombre} del staff?`)) return;
    try {
      await ActividadesExteriorService.eliminarStaff(s.id);
      toast.success('Staff eliminado');
      onCambio();
    } catch (error: any) {
      toast.error(error.message || 'Error al eliminar');
    }
  };

  const abrir = (s: StaffActividad | null = null) => setDialogo({ abierto: true, staff: s });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">
          Staff
          {staff.length > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {staff.length} · {confirmados} confirmado{confirmados === 1 ? '' : 's'}
            </span>
          )}
        </CardTitle>
        <Button size="sm" variant="outline" onClick={() => abrir()}>
          <Plus className="h-4 w-4 mr-1" />
          Agregar
        </Button>
      </CardHeader>
      <CardContent>
        {staff.length === 0 ? (
          <div className="text-center py-6">
            <User className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p className="text-muted-foreground mb-3">No hay staff asignado</p>
            <Button size="sm" variant="outline" onClick={() => abrir()}>
              <Plus className="h-4 w-4 mr-1" />
              Agregar Staff
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {staff.length >= MIN_PARA_BUSCAR && (
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por nombre, apellido, grupo, rol o código..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="pl-10"
                    aria-label="Buscar en el staff"
                  />
                </div>
                {grupos.length > 0 && (
                  <Select value={filtroGrupo} onValueChange={setFiltroGrupo}>
                    <SelectTrigger className="sm:w-56" aria-label="Filtrar por grupo scout">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TODOS}>Todos los grupos</SelectItem>
                      <SelectItem value={PROPIO}>Grupo propio</SelectItem>
                      {grupos.map(([id, nombre]) => (
                        <SelectItem key={id} value={id}>{nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {hayFiltro && (
              <p className="text-xs text-muted-foreground">
                {filtrados.length} de {staff.length}
                {filtrados.length < staff.length && (
                  <button
                    type="button"
                    className="ml-2 underline hover:text-foreground"
                    onClick={() => { setBusqueda(''); setFiltroGrupo(TODOS); }}
                  >
                    Limpiar
                  </button>
                )}
              </p>
            )}

            {filtrados.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nadie coincide con la búsqueda</p>
            )}

            {filtrados.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 shrink-0 bg-primary/10 rounded-full flex items-center justify-center">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      {s.nombre}
                      {s.grupo_scout_nombre && (
                        <Badge variant="outline" className="ml-2 text-xs align-middle">Externo</Badge>
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {nombreRol(s.rol)}
                      {s.grupo_scout_nombre && ` · ${s.grupo_scout_nombre}`}
                      {s.codigo_asociado
                        ? ` · Cód. ${s.codigo_asociado}`
                        : s.grupo_scout_nombre && <span className="text-amber-600"> · Sin Cód. Asociado</span>}
                    </p>
                    {s.responsabilidades && (
                      <p className="text-xs text-muted-foreground line-clamp-1">{s.responsabilidades}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {s.confirmado && (
                    <CheckCircle className="h-5 w-5 text-green-500 mr-1" aria-label="Confirmado" />
                  )}
                  <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar" onClick={() => abrir(s)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    title="Eliminar"
                    onClick={() => eliminar(s)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <AgregarStaffDialog
        open={dialogo.abierto}
        onOpenChange={(abierto) => setDialogo((d) => ({ ...d, abierto }))}
        actividadId={actividadId}
        staff={dialogo.staff}
        onSuccess={onCambio}
      />
    </Card>
  );
}
