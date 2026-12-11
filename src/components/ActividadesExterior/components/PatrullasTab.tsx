/**
 * PatrullasTab - Gestión de patrullas por actividad
 * Permite crear, editar, eliminar patrullas e importar desde el sistema.
 * "Fusionar con…" corrige una patrulla duplicada o mal editada pasando todo
 * lo suyo (integrantes, puntajes, sub campos, pagos) a la correcta.
 */

import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Upload,
  Edit,
  Trash2,
  MoreHorizontal,
  Trophy,
  Merge,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  ActividadesExteriorService,
  PatrullaActividad,
  NuevaPatrullaActividad,
} from '@/services/actividadesExteriorService';
import { toast } from 'sonner';
import { usePermissions } from '@/contexts/PermissionsContext';

// Colores predefinidos para patrullas
const COLORES_PATRULLA = [
  { nombre: 'Azul', valor: '#3B82F6' },
  { nombre: 'Rojo', valor: '#EF4444' },
  { nombre: 'Verde', valor: '#22C55E' },
  { nombre: 'Amarillo', valor: '#EAB308' },
  { nombre: 'Morado', valor: '#A855F7' },
  { nombre: 'Naranja', valor: '#F97316' },
  { nombre: 'Rosa', valor: '#EC4899' },
  { nombre: 'Celeste', valor: '#06B6D4' },
];

// Iconos predefinidos
const ICONOS_PATRULLA = ['🦅', '🐺', '🦁', '🐻', '🦊', '🦌', '🦎', '🐍', '🦉', '🐝', '🏕️', '⛺', '🔥', '🌲', '⭐', '🌙'];

interface PatrullasTabProps {
  actividadId: string;
  patrullas: PatrullaActividad[];
  onRefresh: () => void;
  /** Lleva a la pestaña Puntajes, donde está el ranking (no se repite aquí). */
  onVerRanking?: () => void;
}

const PatrullasTab: React.FC<PatrullasTabProps> = ({
  actividadId,
  patrullas,
  onRefresh,
  onVerRanking,
}) => {
  const { puedeCrear, puedeEditar, puedeEliminar } = usePermissions();
  
  // Dialogs
  const [showCrearDialog, setShowCrearDialog] = useState(false);
  const [showEditarDialog, setShowEditarDialog] = useState(false);
  const [showEliminarDialog, setShowEliminarDialog] = useState(false);
  const [patrullaSeleccionada, setPatrullaSeleccionada] = useState<PatrullaActividad | null>(null);
  // Fusionar: patrulla a quitar y patrulla que queda
  const [fusionOrigen, setFusionOrigen] = useState<PatrullaActividad | null>(null);
  const [fusionDestinoId, setFusionDestinoId] = useState('');
  const [fusionando, setFusionando] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState<NuevaPatrullaActividad>({
    nombre: '',
    color: '#3B82F6',
    icono: '🏕️',
  });
  const [guardando, setGuardando] = useState(false);
  const [importando, setImportando] = useState(false);

  // Estadísticas por patrulla (integrantes scouts + externos, grupo y puntaje).
  // Se toman de api_ranking_patrullas_actividad, que cuenta también a los
  // participantes externos; el conteo que trae la actividad solo cuenta scouts.
  const [estadisticas, setEstadisticas] = useState<Map<string, PatrullaActividad>>(new Map());

  useEffect(() => {
    if (patrullas.length === 0) return;
    ActividadesExteriorService.rankingPatrullasActividad(actividadId)
      .then((data) => setEstadisticas(new Map(data.map((p) => [p.id, p]))))
      .catch((error) => console.error('Error cargando estadísticas de patrullas:', error));
  }, [patrullas, actividadId]);

  const handleCrear = async () => {
    if (!formData.nombre.trim()) {
      toast.error('El nombre es obligatorio');
      return;
    }

    try {
      setGuardando(true);
      await ActividadesExteriorService.crearPatrullaActividad(actividadId, formData);
      toast.success('Patrulla creada correctamente');
      setShowCrearDialog(false);
      resetForm();
      onRefresh();
    } catch (error) {
      console.error('Error creando patrulla:', error);
      toast.error('Error al crear patrulla');
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = async () => {
    if (!patrullaSeleccionada || !formData.nombre.trim()) {
      toast.error('El nombre es obligatorio');
      return;
    }

    try {
      setGuardando(true);
      await ActividadesExteriorService.actualizarPatrullaActividad(patrullaSeleccionada.id, formData);
      toast.success('Patrulla actualizada');
      setShowEditarDialog(false);
      resetForm();
      onRefresh();
    } catch (error) {
      console.error('Error actualizando patrulla:', error);
      toast.error('Error al actualizar patrulla');
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async () => {
    if (!patrullaSeleccionada) return;

    try {
      setGuardando(true);
      await ActividadesExteriorService.eliminarPatrullaActividad(patrullaSeleccionada.id);
      toast.success('Patrulla eliminada');
      setShowEliminarDialog(false);
      setPatrullaSeleccionada(null);
      onRefresh();
    } catch (error: any) {
      const patrulla = patrullaSeleccionada;
      setShowEliminarDialog(false);
      toast.error(error?.message || 'Error al eliminar patrulla', {
        duration: 10000,
        // Tiene datos: ofrecer fusionarla con la patrulla correcta
        ...(error?.tieneDatos && puedeEditar('actividades_exterior') && compatibles(patrulla).length > 0 && {
          action: { label: 'Fusionar con…', onClick: () => openFusionDialog(patrulla) },
        }),
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleImportarSistema = async () => {
    try {
      setImportando(true);
      const result = await ActividadesExteriorService.importarPatrullasSistema(actividadId);
      
      const partes = [
        result.cantidad > 0 && `${result.cantidad} importada(s)`,
        result.enlazadas > 0 && `${result.enlazadas} enlazada(s) a su patrulla del grupo`,
      ].filter(Boolean);
      if (partes.length > 0) toast.success(`Patrullas: ${partes.join(' · ')}`);
      else toast.info('Todas las patrullas del grupo ya estaban en la actividad');
      // Siempre se recarga: la lista refleja lo que hay en la BD aunque el conteo falle
      onRefresh();
    } catch (error) {
      console.error('Error importando patrullas:', error);
      toast.error('Error al importar patrullas');
    } finally {
      setImportando(false);
    }
  };

  const openEditarDialog = (patrulla: PatrullaActividad) => {
    setPatrullaSeleccionada(patrulla);
    setFormData({
      nombre: patrulla.nombre,
      color: patrulla.color,
      icono: patrulla.icono,
    });
    setShowEditarDialog(true);
  };

  // El grupo de origen viene en las estadísticas (ranking); la lista de la actividad no lo trae
  const grupoIdDe = (p: PatrullaActividad) => estadisticas.get(p.id)?.grupo_scout_id ?? p.grupo_scout_id ?? null;
  const grupoNombreDe = (p: PatrullaActividad) => estadisticas.get(p.id)?.grupo_nombre ?? p.grupo_nombre ?? null;
  /** Ej.: "Halcones · Lima 12 · 5 integrantes · 30 pts", para distinguir homónimas. */
  const describirPatrulla = (p: PatrullaActividad) => {
    const est = estadisticas.get(p.id);
    return [
      grupoNombreDe(p) ?? 'Grupo propio',
      `${est?.cantidad_participantes ?? p.cantidad_participantes ?? 0} integrante(s)`,
      `${est?.puntaje_total ?? 0} pts`,
    ].join(' · ');
  };

  /** Patrullas con las que se puede fusionar (mismo grupo de origen). */
  const compatibles = (p: PatrullaActividad | null) =>
    p ? patrullas.filter((x) => x.id !== p.id && grupoIdDe(x) === grupoIdDe(p)) : [];

  const openFusionDialog = (patrulla: PatrullaActividad) => {
    setFusionOrigen(patrulla);
    setFusionDestinoId('');
  };

  const handleFusionar = async () => {
    if (!fusionOrigen || !fusionDestinoId) return;
    const destino = patrullas.find((p) => p.id === fusionDestinoId);
    try {
      setFusionando(true);
      const r = await ActividadesExteriorService.fusionarPatrullasActividad(fusionOrigen.id, fusionDestinoId);
      const movidos = [
        r.scouts > 0 && `${r.scouts} scout(s)`,
        r.externos > 0 && `${r.externos} externo(s)`,
        r.puntajes > 0 && `${r.puntajes} puntaje(s)`,
        r.pagos > 0 && `${r.pagos} pago(s)`,
      ].filter(Boolean);
      toast.success(
        `"${fusionOrigen.nombre}" se fusionó en "${destino?.nombre ?? ''}"` +
          (movidos.length > 0 ? ` · se pasaron ${movidos.join(', ')}` : ''),
      );
      setFusionOrigen(null);
      onRefresh();
    } catch (error: any) {
      toast.error(error?.message || 'No se pudieron fusionar las patrullas', { duration: 10000 });
    } finally {
      setFusionando(false);
    }
  };

  const openEliminarDialog = (patrulla: PatrullaActividad) => {
    setPatrullaSeleccionada(patrulla);
    setShowEliminarDialog(true);
  };

  const resetForm = () => {
    setFormData({
      nombre: '',
      color: '#3B82F6',
      icono: '🏕️',
    });
    setPatrullaSeleccionada(null);
  };


  return (
    <div className="space-y-6">
      {/* Header con acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-medium">Patrullas de la Actividad</h3>
          <p className="text-sm text-muted-foreground">
            Gestiona las patrullas que participan en esta actividad
          </p>
          {onVerRanking && patrullas.length > 0 && (
            <button
              type="button"
              onClick={onVerRanking}
              className="mt-1 text-sm text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Trophy className="h-3.5 w-3.5" />
              Ver ranking en Puntajes
            </button>
          )}
        </div>

        {puedeCrear('actividades_exterior') && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleImportarSistema}
              disabled={importando}
            >
              <Upload className="mr-2 h-4 w-4" />
              {importando ? 'Importando...' : 'Importar del Sistema'}
            </Button>
            <Button onClick={() => setShowCrearDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nueva Patrulla
            </Button>
          </div>
        )}
      </div>

      {/* Lista de patrullas */}
      {patrullas.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">Sin patrullas definidas</h3>
            <p className="text-sm text-muted-foreground mb-4 text-center max-w-md">
              Crea patrullas para organizar a los participantes en equipos. 
              Puedes importar las patrullas existentes del sistema o crear nuevas específicas para esta actividad.
            </p>
            {puedeCrear('actividades_exterior') && (
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleImportarSistema} disabled={importando}>
                  <Upload className="mr-2 h-4 w-4" />
                  Importar del Sistema
                </Button>
                <Button onClick={() => setShowCrearDialog(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Crear Patrulla
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {patrullas.map((patrulla) => {
            const est = estadisticas.get(patrulla.id);
            const puntaje = est?.puntaje_total ?? 0;
            const integrantes = est?.cantidad_participantes ?? patrulla.cantidad_participantes ?? 0;
            const grupo = est?.grupo_nombre ?? patrulla.grupo_nombre;
            
            return (
              <Card key={patrulla.id} className="relative overflow-hidden">
                {/* Barra de color */}
                <div
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ backgroundColor: patrulla.color }}
                />

                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-xl"
                        style={{ backgroundColor: `${patrulla.color}20` }}
                      >
                        {patrulla.icono}
                      </div>
                      <div>
                        <CardTitle className="text-base">{patrulla.nombre}</CardTitle>
                        {grupo && <p className="text-xs text-muted-foreground">{grupo}</p>}
                        <div className="flex items-center gap-1 mt-1">
                          <Trophy className="h-3 w-3 text-amber-500" />
                          <span className="text-sm font-medium text-amber-600">{puntaje} pts</span>
                        </div>
                      </div>
                    </div>

                    {(puedeEditar('actividades_exterior') || puedeEliminar('actividades_exterior')) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {puedeEditar('actividades_exterior') && (
                            <DropdownMenuItem onClick={() => openEditarDialog(patrulla)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                          )}
                          {puedeEditar('actividades_exterior') && compatibles(patrulla).length > 0 && (
                            <DropdownMenuItem onClick={() => openFusionDialog(patrulla)}>
                              <Merge className="mr-2 h-4 w-4" />
                              Fusionar con…
                            </DropdownMenuItem>
                          )}
                          {puedeEliminar('actividades_exterior') && (
                            <DropdownMenuItem
                              onClick={() => openEliminarDialog(patrulla)}
                              className="text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </CardHeader>

                <CardContent>
                  {/* Sin "#N": era el orden de la lista y se confundía con el puesto en el ranking */}
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>{integrantes} integrante{integrantes === 1 ? '' : 's'}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog Crear/Editar Patrulla */}
      <Dialog
        open={showCrearDialog || showEditarDialog}
        onOpenChange={(open) => {
          if (!open) {
            setShowCrearDialog(false);
            setShowEditarDialog(false);
            resetForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {showEditarDialog ? 'Editar Patrulla' : 'Nueva Patrulla'}
            </DialogTitle>
            <DialogDescription>
              {showEditarDialog
                ? 'Modifica los datos de la patrulla'
                : 'Crea una nueva patrulla para esta actividad'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Nombre */}
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre *</Label>
              <Input
                id="nombre"
                placeholder="Ej: Águilas, Lobos, Equipo A..."
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              />
            </div>

            {/* Color */}
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {COLORES_PATRULLA.map((color) => (
                  <button
                    key={color.valor}
                    type="button"
                    onClick={() => setFormData({ ...formData, color: color.valor })}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      formData.color === color.valor
                        ? 'border-foreground scale-110'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: color.valor }}
                    title={color.nombre}
                  />
                ))}
              </div>
            </div>

            {/* Icono */}
            <div className="space-y-2">
              <Label>Icono</Label>
              <div className="flex flex-wrap gap-2">
                {ICONOS_PATRULLA.map((icono) => (
                  <button
                    key={icono}
                    type="button"
                    onClick={() => setFormData({ ...formData, icono })}
                    className={`w-10 h-10 rounded-lg border text-xl flex items-center justify-center transition-all ${
                      formData.icono === icono
                        ? 'border-primary bg-primary/10'
                        : 'border-muted hover:bg-muted'
                    }`}
                  >
                    {icono}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview */}
            <div className="space-y-2">
              <Label>Vista previa</Label>
              <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/50">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xl"
                  style={{ backgroundColor: `${formData.color}20` }}
                >
                  {formData.icono}
                </div>
                <span className="font-medium" style={{ color: formData.color }}>
                  {formData.nombre || 'Nombre de patrulla'}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCrearDialog(false);
                setShowEditarDialog(false);
                resetForm();
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={showEditarDialog ? handleEditar : handleCrear}
              disabled={guardando || !formData.nombre.trim()}
            >
              {guardando ? 'Guardando...' : showEditarDialog ? 'Guardar Cambios' : 'Crear Patrulla'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Alert Dialog Eliminar */}
      <AlertDialog open={showEliminarDialog} onOpenChange={setShowEliminarDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar patrulla?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará la patrulla "{patrullaSeleccionada?.nombre}".
              Solo se puede eliminar si no tiene integrantes, puntajes ni pagos; si los tiene,
              usa "Fusionar con…" para pasarlos a la patrulla correcta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEliminar}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {guardando ? 'Eliminando...' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Fusionar */}
      <Dialog open={!!fusionOrigen} onOpenChange={(abierto) => !abierto && setFusionOrigen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Merge className="h-5 w-5" />
              Fusionar patrulla
            </DialogTitle>
            <DialogDescription>
              Todo lo de "{fusionOrigen?.nombre}" (integrantes, puntajes, sub campos y pagos) pasará a la
              patrulla que elijas, y "{fusionOrigen?.nombre}" se eliminará. Úsalo para quitar una patrulla
              duplicada o que quedó mal tras una edición.
            </DialogDescription>
          </DialogHeader>

          {fusionOrigen && (
            <p className="text-sm rounded-md bg-muted/50 p-3">
              <span className="font-medium">{fusionOrigen.icono} {fusionOrigen.nombre}</span>
              <span className="block text-muted-foreground">{describirPatrulla(fusionOrigen)}</span>
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="fusion-destino">Pasar todo a</Label>
            <Select value={fusionDestinoId} onValueChange={setFusionDestinoId}>
              <SelectTrigger id="fusion-destino">
                <SelectValue placeholder="Elige la patrulla correcta" />
              </SelectTrigger>
              <SelectContent>
                {compatibles(fusionOrigen).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.icono} {p.nombre}
                    <span className="ml-2 text-xs text-muted-foreground">{describirPatrulla(p)}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Solo se listan patrullas del mismo grupo ({fusionOrigen ? grupoNombreDe(fusionOrigen) ?? 'grupo propio' : ''}).
              Si las dos tienen puntaje en el mismo juego, se te pedirá corregirlo antes en Puntajes.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFusionOrigen(null)}>
              Cancelar
            </Button>
            <Button onClick={handleFusionar} disabled={!fusionDestinoId || fusionando}>
              {fusionando ? 'Fusionando...' : 'Fusionar y eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PatrullasTab;
