/**
 * Detalle de Actividad al Aire Libre
 * Vista completa con programa, participantes, presupuesto, etc.
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Tent,
  Flag,
  FileText,
  ClipboardList,
  Award,
  Utensils,
  Plus,
  Edit,
  CheckCircle,
  AlertCircle,
  User,
  ChevronDown,
  ChevronUp,
  Trash2,
  ShoppingCart,
  ExternalLink,
  Trophy
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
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
  ActividadExteriorCompleta,
  ProgramaActividad,
  DashboardPresupuesto,
  getEmojiTipoActividad,
  ESTADOS_ACTIVIDAD_EXTERIOR,
  TIPOS_COMIDA_ACTIVIDAD,
} from '@/services/actividadesExteriorService';
import { toast } from 'sonner';
import { usePermissions } from '@/contexts/PermissionsContext';

// Diálogos
import NuevoProgramaDialog from './dialogs/NuevoProgramaDialog';
import InscribirParticipantesDialog from './dialogs/InscribirParticipantesDialog';
import NuevoMenuDialog from './dialogs/NuevoMenuDialog';
import RegistrarPuntajeDialog from './dialogs/RegistrarPuntajeDialog';
import AgregarStaffDialog from './dialogs/AgregarStaffDialog';
import SubirDocumentoDialog from './dialogs/SubirDocumentoDialog';
import RegistrarCompraDialog from './dialogs/RegistrarCompraDialog';
import RegistrarPagoDialog from './dialogs/RegistrarPagoDialog';
import GestionarAutorizacionDialog from './dialogs/GestionarAutorizacionDialog';
import NuevaActividadDialog from './dialogs/NuevaActividadDialog';
import EditarParticipanteDialog from './dialogs/EditarParticipanteDialog';

// Componentes de gestión
import LogisticaTab from './components/LogisticaTab';
import PresupuestoDashboard from './components/PresupuestoDashboard';
import IngredientesMenu from './components/IngredientesMenu';
import MaterialesBloque from './components/MaterialesBloque';
import PatrullasTab from './components/PatrullasTab';
import SubCamposTab from './components/SubCamposTab';
import InventarioTab from './components/InventarioTab';
import ReportesTab from './components/ReportesTab';
import ParticipantesExternosCard from './components/ParticipantesExternosCard';
import { useParticipantesExternos } from './hooks/useParticipantesExternos';
import { useConfigSubcampos } from './hooks/useConfigSubcampos';
import RankingSubcampos from './components/RankingSubcampos';
import { ConfigPuntaje } from './components/ConfigPuntaje';
import { MenuAsignar } from './components/MenuAsignar';
import { moverDePatrulla, totalesPagosExternos } from '@/services/participantesExternosService';

interface ActividadDetalleProps {
  actividadId: string;
  onBack: () => void;
  onRefresh: () => void;
}

const ActividadDetalle: React.FC<ActividadDetalleProps> = ({
  actividadId,
  onBack,
  onRefresh,
}) => {
  // Permisos
  const { puedeCrear, puedeEditar, puedeEliminar, tienePermisoAireLibre } = usePermissions();

  // Participantes externos: una sola carga, compartida por el encabezado y su pestaña
  const externos = useParticipantesExternos(actividadId, tienePermisoAireLibre('tab_participantes'));
  const totalExternos = externos.listado.participantes.length;

  // Sub campos: modo (por patrullas / por juegos) y sub campo de cada juego
  const configSubcampos = useConfigSubcampos(
    actividadId,
    tienePermisoAireLibre('tab_programa') || tienePermisoAireLibre('tab_subcampos') || tienePermisoAireLibre('tab_puntajes'),
  );
  const [subTabParticipantes, setSubTabParticipantes] = useState<'scouts' | 'externos'>('scouts');
  const subTabElegidoPorUsuario = useRef(false);
  
  const [loading, setLoading] = useState(true);
  const [actividad, setActividad] = useState<ActividadExteriorCompleta | null>(null);
  const [activeTab, setActiveTab] = useState('resumen');
  const [programasExpandidos, setProgramasExpandidos] = useState<Set<string>>(new Set());

  // En eventos abiertos los externos son mayoría: abrir directamente en esa vista
  // (solo la primera vez y si el usuario no eligió otra cosa)
  const cantidadScouts = actividad?.participantes.length ?? 0;
  useEffect(() => {
    if (!externos.cargando && !subTabElegidoPorUsuario.current && totalExternos > cantidadScouts) {
      setSubTabParticipantes('externos');
    }
  }, [externos.cargando, totalExternos, cantidadScouts]);
  
  // Dialogs
  const [showEliminarDialog, setShowEliminarDialog] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [showEditarActividadDialog, setShowEditarActividadDialog] = useState(false);
  const [showProgramaDialog, setShowProgramaDialog] = useState(false);
  const [programaEditar, setProgramaEditar] = useState<ProgramaActividad | null>(null);
  const [showParticipantesDialog, setShowParticipantesDialog] = useState(false);
  const [showMenuDialog, setShowMenuDialog] = useState(false);
  const [dashboardPresupuesto, setDashboardPresupuesto] = useState<DashboardPresupuesto | null>(null);
  const [, setMenuEditar] = useState<any>(null);
  const [bloqueParaPuntaje, setBloqueParaPuntaje] = useState<{ id: string; nombre: string } | null>(null);
  const [showStaffDialog, setShowStaffDialog] = useState(false);
  const [showDocumentoDialog, setShowDocumentoDialog] = useState(false);
  const [showCompraDialog, setShowCompraDialog] = useState(false);
  const [, setCompraEditar] = useState<any>(null);
  const [showPagoDialog, setShowPagoDialog] = useState(false);
  const [participantePago, setParticipantePago] = useState<any>(null);
  const [showAutorizacionDialog, setShowAutorizacionDialog] = useState(false);
  const [participanteAutorizacion, setParticipanteAutorizacion] = useState<any>(null);
  const [showEditarParticipanteDialog, setShowEditarParticipanteDialog] = useState(false);
  const [participanteEditar, setParticipanteEditar] = useState<any>(null);

  // Función para abrir el dialog de editar programa
  const handleEditarPrograma = (programa: ProgramaActividad) => {
    if (!puedeEditar('actividades_exterior')) {
      toast.error('No tienes permiso para editar programas');
      return;
    }
    setProgramaEditar(programa);
    setShowProgramaDialog(true);
  };

  // Función para abrir el dialog de nuevo programa
  const handleNuevoPrograma = () => {
    if (!puedeCrear('actividades_exterior')) {
      toast.error('No tienes permiso para crear programas');
      return;
    }
    setProgramaEditar(null);
    setShowProgramaDialog(true);
  };

  // Handlers para eliminar programa
  const handleEliminarPrograma = async (programaId: string, nombre: string) => {
    if (!puedeEliminar('actividades_exterior')) {
      toast.error('No tienes permiso para eliminar programas');
      return;
    }
    if (confirm(`¿Eliminar programa "${nombre}" y todos sus bloques?`)) {
      try {
        await ActividadesExteriorService.eliminarPrograma(programaId);
        toast.success('Programa eliminado');
        cargarActividad();
      } catch (error: any) {
        toast.error(error.message || 'Error al eliminar');
      }
    }
  };

  // Handlers para menú
  const handleEditarMenu = (item: any) => {
    if (!puedeEditar('actividades_exterior')) {
      toast.error('No tienes permiso para editar el menú');
      return;
    }
    setMenuEditar(item);
    setShowMenuDialog(true);
  };

  const handleNuevoMenu = () => {
    if (!puedeCrear('actividades_exterior')) {
      toast.error('No tienes permiso para crear items de menú');
      return;
    }
    setMenuEditar(null);
    setShowMenuDialog(true);
  };

  const handleEliminarMenu = async (menuId: string, nombrePlato: string) => {
    if (!puedeEliminar('actividades_exterior')) {
      toast.error('No tienes permiso para eliminar items del menú');
      return;
    }
    if (confirm(`¿Eliminar "${nombrePlato}" del menú?`)) {
      try {
        await ActividadesExteriorService.eliminarMenu(menuId);
        toast.success('Plato eliminado del menú');
        cargarActividad();
      } catch (error: any) {
        toast.error(error.message || 'Error al eliminar');
      }
    }
  };

  // Handlers para compras
  const handleEditarCompra = (compra: any) => {
    if (!puedeEditar('actividades_exterior')) {
      toast.error('No tienes permiso para editar compras');
      return;
    }
    setCompraEditar(compra);
    setShowCompraDialog(true);
  };

  const handleNuevaCompra = () => {
    if (!tienePermisoAireLibre('registrar_compras')) {
      toast.error('No tienes permiso para registrar compras');
      return;
    }
    setCompraEditar(null);
    setShowCompraDialog(true);
  };

  // Handler para pagos
  const handleRegistrarPago = (participante: any) => {
    if (!tienePermisoAireLibre('gestionar_pagos')) {
      toast.error('No tienes permiso para gestionar pagos');
      return;
    }
    setParticipantePago(participante);
    setShowPagoDialog(true);
  };

  // Handler para autorización
  const handleGestionarAutorizacion = (participante: any) => {
    setParticipanteAutorizacion(participante);
    setShowAutorizacionDialog(true);
  };

  // Handler para editar participante (monto, observaciones, etc.)
  const handleEditarParticipante = (participante: any) => {
    if (!puedeEditar('actividades_exterior')) {
      toast.error('No tienes permiso para editar participantes');
      return;
    }
    setParticipanteEditar(participante);
    setShowEditarParticipanteDialog(true);
  };

  // Handler para eliminar participante
  const handleEliminarParticipante = async (participante: any) => {
    if (!puedeEliminar('actividades_exterior')) {
      toast.error('No tienes permiso para eliminar participantes');
      return;
    }
    if (confirm(`¿Eliminar a ${participante.scout_nombre} de la actividad?`)) {
      try {
        await ActividadesExteriorService.eliminarParticipante(participante.id);
        toast.success('Participante eliminado');
        cargarActividad();
      } catch (error: any) {
        toast.error(error.message || 'Error al eliminar participante');
      }
    }
  };

  // Handler para eliminar participantes sin pago
  const handleEliminarNoPagados = async () => {
    if (!puedeEliminar('actividades_exterior')) {
      toast.error('No tienes permiso para eliminar participantes');
      return;
    }
    const noPagados = actividad?.participantes.filter(p => !p.monto_pagado || p.monto_pagado === 0) || [];
    if (noPagados.length === 0) {
      toast.info('No hay participantes sin pago');
      return;
    }
    if (confirm(`¿Eliminar ${noPagados.length} participante(s) que no han pagado?`)) {
      try {
        let eliminados = 0;
        for (const p of noPagados) {
          try {
            await ActividadesExteriorService.eliminarParticipante(p.id);
            eliminados++;
          } catch (e) {
            console.error('Error eliminando:', p.scout_nombre);
          }
        }
        toast.success(`${eliminados} participante(s) eliminado(s)`);
        cargarActividad();
      } catch (error: any) {
        toast.error(error.message || 'Error al eliminar');
      }
    }
  };

  // Handler para confirmar/desconfirmar participante
  const handleToggleConfirmado = async (participante: any) => {
    try {
      const nuevoEstado = !participante.confirmado;
      await ActividadesExteriorService.confirmarParticipante(participante.id, nuevoEstado);
      toast.success(nuevoEstado ? 'Participante confirmado' : 'Confirmación removida');
      cargarActividad();
    } catch (error: any) {
      toast.error(error.message || 'Error al actualizar confirmación');
    }
  };

  // Handler para eliminar puntaje
  const handleEliminarPuntaje = async (puntajeId: string) => {
    if (!puedeEliminar('actividades_exterior')) {
      toast.error('No tienes permiso para eliminar puntajes');
      return;
    }
    if (confirm('¿Eliminar este puntaje?')) {
      try {
        await ActividadesExteriorService.eliminarPuntaje(puntajeId);
        toast.success('Puntaje eliminado');
        cargarActividad();
      } catch (error: any) {
        toast.error(error.message || 'Error al eliminar');
      }
    }
  };

  useEffect(() => {
    cargarActividad();
  }, [actividadId]);

  const cargarActividad = async () => {
    try {
      setLoading(true);
      const data = await ActividadesExteriorService.obtenerActividad(actividadId);
      setActividad(data);
      
      // Cargar dashboard de presupuesto calculado
      try {
        const dashboardData = await ActividadesExteriorService.obtenerDashboardPresupuesto(actividadId);
        setDashboardPresupuesto(dashboardData);
      } catch (e) {
        console.log('Dashboard presupuesto no disponible:', e);
        setDashboardPresupuesto(null);
      }
      
      // Expandir primer programa por defecto
      if (data.programas.length > 0) {
        setProgramasExpandidos(new Set([data.programas[0].id]));
      }
    } catch (error) {
      console.error('Error cargando actividad:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatMonto = (monto: number): string => {
    return `S/ ${(monto || 0).toFixed(2)}`;
  };

  const togglePrograma = (id: string) => {
    setProgramasExpandidos(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleEliminarActividad = async () => {
    try {
      setEliminando(true);
      await ActividadesExteriorService.eliminarActividad(actividadId);
      toast.success('Actividad eliminada exitosamente');
      onRefresh();
      onBack();
    } catch (error) {
      console.error('Error eliminando actividad:', error);
      toast.error('Error al eliminar la actividad');
    } finally {
      setEliminando(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  if (!actividad) {
    return (
      <div className="text-center py-16">
        <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">Actividad no encontrada</h3>
        <Button onClick={onBack}>Volver al listado</Button>
      </div>
    );
  }

  const estadoInfo = ESTADOS_ACTIVIDAD_EXTERIOR.find(e => e.value === actividad.estado);

  // Estadísticas
  const participantesConfirmados = actividad.participantes.filter(p => p.confirmado).length;
  const autorizacionesRecibidas = actividad.participantes.filter(p => 
    p.estado_autorizacion === 'FIRMADA' || p.estado_autorizacion === 'RECIBIDA' || p.estado_autorizacion === 'EXONERADA'
  ).length;
  // Recaudado de la actividad = pagos de scouts del grupo + pagos de patrullas externas
  const totalRecaudado =
    actividad.participantes.reduce((sum, p) => sum + (p.monto_pagado || 0), 0) +
    totalesPagosExternos(externos.pagos).recaudado;
  // Presupuesto estimado desde ingredientes + materiales + logística
  const totalPresupuesto = dashboardPresupuesto?.total_estimado || 0;
  // Gastado real: ítems comprados + compras directas
  const totalGastado = dashboardPresupuesto?.total_real || 0;
  const saldoCaja = totalRecaudado - totalGastado;
  const totalComprasDirectas = actividad.compras?.reduce((sum, c) => sum + c.monto_total, 0) || 0;
  const disponible = totalPresupuesto - totalGastado;

  // Calcular días de actividad
  const diasActividad = (() => {
    if (!actividad.fecha_inicio || !actividad.fecha_fin) return 1;
    const inicio = new Date(actividad.fecha_inicio);
    const fin = new Date(actividad.fecha_fin);
    return Math.max(1, Math.ceil((fin.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  })();

  // Ranking de puntajes
  const rankingAgrupado = actividad.puntajes.reduce((acc, p) => {
    if (!acc[p.patrulla_actividad_id]) {
      acc[p.patrulla_actividad_id] = { nombre: p.patrulla_nombre, total: 0 };
    }
    acc[p.patrulla_actividad_id].total += p.puntaje;
    return acc;
  }, {} as Record<string, { nombre: string; total: number }>);

  const rankingSorted = Object.entries(rankingAgrupado)
    .sort(([, a], [, b]) => b.total - a.total);

  // Staff por persona (nombre + grupo) para mostrar jefes de juego
  const staffPorPersona = new Map(actividad.staff.map((st) => [st.persona_id, st]));
  const nombreJefe = (personaId?: string | null) => {
    const st = personaId ? staffPorPersona.get(personaId) : undefined;
    return st ? `${st.nombre}${st.grupo_scout_nombre ? ` (${st.grupo_scout_nombre})` : ''}` : null;
  };

  // Juegos asignados a cada sub campo, con su jefe (modo por juegos)
  const juegosPorSubcampo = new Map<string, { nombre: string; jefe: string | null }[]>();
  let totalJuegos = 0;
  actividad.programas.forEach((pr) =>
    pr.bloques.forEach((b) => {
      totalJuegos += 1;
      const sc = b.id ? configSubcampos.subcampoDeJuego.get(b.id) : undefined;
      if (sc) {
        juegosPorSubcampo.set(sc, [
          ...(juegosPorSubcampo.get(sc) ?? []),
          { nombre: b.nombre, jefe: nombreJefe(b.responsable_id) },
        ]);
      }
    }),
  );
  const subcamposComoDestino = configSubcampos.subcampos.map((sc) => ({
    id: sc.id,
    etiqueta: `${sc.icono ?? '🚩'} ${sc.nombre}`,
  }));
  /** persona → juego (con sub campo) que dirige, sin contar el programa indicado. */
  const jefeDeJuegoFuera = (programaId?: string) => {
    const mapa = new Map<string, string>();
    actividad.programas.forEach((pr) => {
      if (pr.id === programaId) return;
      pr.bloques.forEach((b) => {
        if (b.id && b.responsable_id && configSubcampos.subcampoDeJuego.has(b.id)) mapa.set(b.responsable_id, b.nombre);
      });
    });
    return mapa;
  };

  const asignarSubcampoAJuego =
    configSubcampos.modo === 'JUEGOS' && configSubcampos.subcampos.length > 0 && puedeEditar('actividades_exterior');

  // Patrullas DEL GRUPO = las de la actividad que no son externas (sin mezclar orígenes)
  const idsPatrullasExternas = new Set(externos.listado.patrullas.map((pa) => pa.id));
  const patrullasDelGrupo = (actividad.patrullas_actividad || [])
    .filter((pa) => !idsPatrullasExternas.has(pa.id))
    .map((pa) => ({ id: pa.id, etiqueta: pa.nombre }));
  const nombrePatrullaGrupo = (id?: string | null) =>
    patrullasDelGrupo.find((pa) => pa.id === id)?.etiqueta ?? null;

  /** Cambia la patrulla de un scout (sin recargar toda la página) y ofrece deshacer. */
  const moverScout = async (p: { id: string; scout_nombre: string }, destino: string | null, esDeshacer = false) => {
    const aplicarLocal = (patrullaId: string | null) =>
      setActividad((a) =>
        a ? { ...a, participantes: a.participantes.map((x) => (x.id === p.id ? { ...x, patrulla_actividad_id: patrullaId ?? undefined } : x)) } : a,
      );
    try {
      const origen = await moverDePatrulla('scout', p.id, destino);
      aplicarLocal(destino);
      if (esDeshacer) {
        toast.success('Movimiento deshecho');
        return;
      }
      toast.success(`${p.scout_nombre} → ${nombrePatrullaGrupo(destino) ?? 'Sin patrulla'}`, {
        action: { label: 'Deshacer', onClick: () => moverScout(p, origen, true) },
      });
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  // Grupo de las patrullas externas (ya cargado): distingue "Delfines" de dos grupos
  const grupoDePatrulla = new Map(externos.listado.patrullas.map((pa) => [pa.id, pa.grupo_nombre]));
  const etiquetaGrupoRanking = (patrullaId: string) => {
    const grupo = grupoDePatrulla.get(patrullaId);
    return grupo ? <span className="font-normal text-muted-foreground"> · {grupo}</span> : null;
  };

  return (
    <div className="container mx-auto py-6 px-4">
      {/* Header con navegación */}
      <div className="flex items-start gap-4 mb-6">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-1">
            <span className="text-3xl">{getEmojiTipoActividad(actividad.tipo)}</span>
            <h1 className="text-2xl font-bold">{actividad.nombre}</h1>
            <Badge variant="outline" className="ml-2">{actividad.codigo}</Badge>
            <Badge 
              className={`ml-2 ${
                estadoInfo?.color === 'green' ? 'bg-green-100 text-green-700' :
                estadoInfo?.color === 'blue' ? 'bg-blue-100 text-blue-700' :
                estadoInfo?.color === 'yellow' ? 'bg-yellow-100 text-yellow-700' :
                estadoInfo?.color === 'red' ? 'bg-red-100 text-red-700' :
                ''
              }`}
            >
              {estadoInfo?.label}
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {actividad.fecha_inicio}
              {actividad.fecha_fin !== actividad.fecha_inicio && ` - ${actividad.fecha_fin}`}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {actividad.ubicacion}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {actividad.participantes.length + totalExternos} participantes
              {totalExternos > 0 && (
                <span className="text-xs">
                  ({actividad.participantes.length} scouts · {totalExternos} externos)
                </span>
              )}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setShowEditarActividadDialog(true)}
          >
            <Edit className="h-4 w-4 mr-2" />
            Editar
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="text-red-600 hover:bg-red-50"
            onClick={() => setShowEliminarDialog(true)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Eliminar
          </Button>
        </div>
      </div>

      {/* KPIs rápidos */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-sm text-muted-foreground">Confirmados</div>
            <div className="text-2xl font-bold text-green-600">
              {participantesConfirmados}/{actividad.participantes.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-sm text-muted-foreground">Autorizaciones</div>
            <div className="text-2xl font-bold text-blue-600">
              {autorizacionesRecibidas}/{actividad.participantes.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-sm text-muted-foreground">Recaudado</div>
            <div className="text-2xl font-bold text-emerald-600">
              {formatMonto(totalRecaudado)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-sm text-muted-foreground">Gastado</div>
            <div className="text-2xl font-bold">
              {formatMonto(totalGastado)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-sm text-muted-foreground">
              {saldoCaja >= 0 ? 'Saldo a favor' : 'Saldo en contra'}
            </div>
            <div className={`text-2xl font-bold ${saldoCaja >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {formatMonto(Math.abs(saldoCaja))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs de contenido */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 flex-wrap">
          {tienePermisoAireLibre('tab_resumen') && (
            <TabsTrigger value="resumen">📋 Resumen</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_programa') && (
            <TabsTrigger value="programa">📅 Programa</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_participantes') && (
            <TabsTrigger value="participantes">👥 Participantes</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_patrullas') && (
            <TabsTrigger value="patrullas">🏕️ Patrullas</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_subcampos') && (
            <TabsTrigger value="subcampos">🚩 Sub Campos</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_presupuesto') && (
            <TabsTrigger value="presupuesto">💰 Presupuesto</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_compras') && (
            <TabsTrigger value="compras">🛒 Compras</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_menu') && (
            <TabsTrigger value="menu">🍽️ Menú</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_logistica') && (
            <TabsTrigger value="logistica">📦 Logística</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_inventario') && (
            <TabsTrigger value="inventario">🎒 Inventario</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_puntajes') && (
            <TabsTrigger value="puntajes">🏆 Puntajes</TabsTrigger>
          )}
          {tienePermisoAireLibre('tab_reportes') && (
            <TabsTrigger value="reportes">📊 Reportes</TabsTrigger>
          )}
        </TabsList>

        {/* Tab Resumen */}
        <TabsContent value="resumen">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Información general */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Información General</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {actividad.descripcion && (
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Descripción</h4>
                    <p className="text-sm">{actividad.descripcion}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Punto de encuentro</h4>
                    <p className="text-sm">{actividad.punto_encuentro_lugar || actividad.punto_encuentro || 'No especificado'}</p>
                    {actividad.punto_encuentro_referencia && (
                      <p className="text-xs text-muted-foreground">{actividad.punto_encuentro_referencia}</p>
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Hora concentración</h4>
                    <p className="text-sm">{actividad.hora_concentracion || 'No especificada'}</p>
                  </div>
                </div>
                {actividad.equipamiento_obligatorio && (
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Equipamiento Obligatorio</h4>
                    <p className="text-sm">{actividad.equipamiento_obligatorio}</p>
                  </div>
                )}
                {actividad.equipamiento_opcional && (
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Equipamiento Opcional</h4>
                    <p className="text-sm">{actividad.equipamiento_opcional}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Staff */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Staff</CardTitle>
                <Button size="sm" variant="outline" onClick={() => setShowStaffDialog(true)}>
                  <Plus className="h-4 w-4 mr-1" />
                  Agregar
                </Button>
              </CardHeader>
              <CardContent>
                {actividad.staff.length === 0 ? (
                  <div className="text-center py-6">
                    <User className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
                    <p className="text-muted-foreground mb-3">No hay staff asignado</p>
                    <Button size="sm" variant="outline" onClick={() => setShowStaffDialog(true)}>
                      <Plus className="h-4 w-4 mr-1" />
                      Agregar Staff
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {actividad.staff.map(s => (
                      <div key={s.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                            <User className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">
                              {s.nombre}
                              {s.grupo_scout_nombre && (
                                <Badge variant="outline" className="ml-2 text-xs align-middle">Externo</Badge>
                              )}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {s.rol}
                              {s.grupo_scout_nombre && ` · ${s.grupo_scout_nombre}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {s.confirmado && (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          )}
                          <Button 
                            size="icon" 
                            variant="ghost"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={async () => {
                              if (confirm(`¿Eliminar a ${s.nombre} del staff?`)) {
                                try {
                                  await ActividadesExteriorService.eliminarStaff(s.id);
                                  toast.success('Staff eliminado');
                                  cargarActividad();
                                } catch (error: any) {
                                  toast.error(error.message || 'Error al eliminar');
                                }
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Documentos */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Documentos</CardTitle>
                <Button size="sm" variant="outline" onClick={() => setShowDocumentoDialog(true)}>
                  <Plus className="h-4 w-4 mr-1" />
                  Subir
                </Button>
              </CardHeader>
              <CardContent>
                {actividad.documentos.length === 0 ? (
                  <div className="text-center py-6">
                    <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
                    <p className="text-muted-foreground mb-3">No hay documentos adjuntos</p>
                    <Button size="sm" variant="outline" onClick={() => setShowDocumentoDialog(true)}>
                      <Plus className="h-4 w-4 mr-1" />
                      Subir Documento
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {actividad.documentos.map(doc => (
                      <div key={doc.id} className="flex items-center gap-3 p-2 hover:bg-muted/50 rounded group">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{doc.nombre}</p>
                          <p className="text-xs text-muted-foreground">{doc.tipo}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {doc.url_archivo && (
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => window.open(doc.url_archivo, '_blank')}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          )}
                          <Button 
                            size="sm" 
                            variant="ghost"
                            className="text-destructive hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={async () => {
                              if (confirm(`¿Eliminar documento "${doc.nombre}"?`)) {
                                try {
                                  await ActividadesExteriorService.eliminarDocumentoRPC(doc.id);
                                  toast.success('Documento eliminado');
                                  cargarActividad();
                                } catch (error: any) {
                                  toast.error(error.message || 'Error al eliminar');
                                }
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Ranking rápido */}
            {rankingSorted.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Award className="h-5 w-5 text-yellow-500" />
                    Ranking de Patrullas
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {rankingSorted.slice(0, 5).map(([id, data], index) => (
                      <div key={id} className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                          index === 0 ? 'bg-yellow-100 text-yellow-700' :
                          index === 1 ? 'bg-gray-200 text-gray-700' :
                          index === 2 ? 'bg-orange-100 text-orange-700' :
                          'bg-muted text-muted-foreground'
                        }`}>
                          {index + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">{data.nombre}{etiquetaGrupoRanking(id)}</p>
                        </div>
                        <p className="font-bold">{data.total} pts</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Tab Programa */}
        <TabsContent value="programa">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Programa de Actividades</CardTitle>
                <CardDescription>Agenda día por día</CardDescription>
              </div>
              <Button onClick={handleNuevoPrograma}>
                <Plus className="h-4 w-4 mr-2" />
                Agregar Programa
              </Button>
            </CardHeader>
            <CardContent>
              {actividad.programas.length === 0 ? (
                <div className="text-center py-12">
                  <ClipboardList className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Sin programa aún</h3>
                  <p className="text-muted-foreground mb-4">
                    Crea el programa día a día con las actividades planificadas
                  </p>
                  <Button onClick={handleNuevoPrograma}>
                    <Plus className="h-4 w-4 mr-2" />
                    Crear Programa
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {actividad.programas.map((programa, pIndex) => (
                    <Collapsible 
                      key={programa.id}
                      open={programasExpandidos.has(programa.id)}
                      onOpenChange={() => togglePrograma(programa.id)}
                    >
                      <Card>
                        <CollapsibleTrigger asChild>
                          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                                  programa.tipo === 'DIURNO' ? 'bg-yellow-100 text-yellow-700' : 'bg-indigo-100 text-indigo-700'
                                }`}>
                                  {programa.tipo === 'DIURNO' ? '☀️' : '🌙'}
                                </div>
                                <div>
                                  <CardTitle className="text-base">
                                    {programa.nombre || `Programa ${pIndex + 1}`}
                                  </CardTitle>
                                  <CardDescription>
                                    {programa.fecha}
                                    {programa.hora_inicio && ` • ${programa.hora_inicio}`}
                                    {programa.hora_fin && ` - ${programa.hora_fin}`}
                                  </CardDescription>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {/* Botón Editar Programa */}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditarPrograma(programa);
                                  }}
                                  className="h-8 w-8 p-0"
                                  title="Editar programa y bloques"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                {/* Botón Eliminar Programa */}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEliminarPrograma(programa.id, programa.nombre);
                                  }}
                                  className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                                  title="Eliminar programa"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                                <Badge variant="outline">
                                  {programa.bloques.length} bloques
                                </Badge>
                                {programasExpandidos.has(programa.id) ? (
                                  <ChevronUp className="h-5 w-5" />
                                ) : (
                                  <ChevronDown className="h-5 w-5" />
                                )}
                              </div>
                            </div>
                          </CardHeader>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <CardContent>
                            {programa.bloques.length === 0 ? (
                              <p className="text-muted-foreground text-center py-4">
                                No hay bloques de actividades
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {programa.bloques.map((bloque, index) => (
                                  <Collapsible key={bloque.id || index}>
                                    <div className="border rounded-lg overflow-hidden">
                                      <CollapsibleTrigger asChild>
                                        <div className="flex gap-4 p-3 hover:bg-muted/30 transition-colors cursor-pointer group">
                                          <div className="text-sm font-mono text-muted-foreground whitespace-nowrap pt-0.5">
                                            {bloque.hora_inicio} - {bloque.hora_fin}
                                          </div>
                                          <div className="flex-1">
                                            <div className="flex items-center justify-between">
                                              <h4 className="font-medium">{bloque.nombre}</h4>
                                              <ChevronDown className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                            {bloque.descripcion && (
                                              <p className="text-sm text-muted-foreground">{bloque.descripcion}</p>
                                            )}
                                            <div className="flex items-center gap-2 mt-1">
                                              {bloque.tipo_bloque && (
                                                <Badge variant="outline" className="text-xs">
                                                  {bloque.tipo_bloque}
                                                </Badge>
                                              )}
                                              {(bloque.objetivo_ids?.length ?? 0) > 0 && (
                                                <Badge variant="secondary" className="text-xs">
                                                  🎯 {bloque.objetivo_ids?.length} objetivo(s)
                                                </Badge>
                                              )}
                                              <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                                                🧰 Materiales
                                              </Badge>
                                              {/* Jefe del juego (staff del grupo o externo) */}
                                              {nombreJefe(bloque.responsable_id) && (
                                                <Badge variant="outline" className="text-xs">👤 {nombreJefe(bloque.responsable_id)}</Badge>
                                              )}
                                              {/* Modo por juegos: a qué sub campo pertenece este juego (un clic) */}
                                              {configSubcampos.modo === 'JUEGOS' && bloque.id && (() => {
                                                const scId = configSubcampos.subcampoDeJuego.get(bloque.id) ?? null;
                                                const sc = configSubcampos.subcampos.find((x) => x.id === scId);
                                                const etiqueta = sc ? `${sc.icono ?? '🚩'} ${sc.nombre}` : '🚩 Sin sub campo';
                                                return asignarSubcampoAJuego ? (
                                                  // stopPropagation: no abrir/cerrar el juego al usar el menú
                                                  <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                                                    <MenuAsignar
                                                      titulo="Sub campo del juego"
                                                      textoNinguno="Sin sub campo"
                                                      textoVacio="No hay otros sub campos."
                                                      icono={Flag}
                                                      destinos={subcamposComoDestino}
                                                      actualId={scId}
                                                      onMover={(destino) => configSubcampos.asignarJuego(bloque.id!, bloque.nombre, destino)}
                                                      trigger={
                                                        <button
                                                          type="button"
                                                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs hover:bg-muted ${sc ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-amber-300 text-amber-700'}`}
                                                          aria-label={`Sub campo de ${bloque.nombre}: cambiar`}
                                                        >
                                                          {etiqueta}
                                                          <ChevronDown className="h-3 w-3" />
                                                        </button>
                                                      }
                                                    />
                                                  </span>
                                                ) : (
                                                  <Badge variant="outline" className="text-xs">{etiqueta}</Badge>
                                                );
                                              })()}
                                            </div>
                                          </div>
                                        </div>
                                      </CollapsibleTrigger>
                                      <CollapsibleContent>
                                        <div className="border-t bg-muted/20 p-3 space-y-3">
                                          {bloque.id && tienePermisoAireLibre('registrar_puntajes') && (
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={() => setBloqueParaPuntaje({ id: bloque.id!, nombre: bloque.nombre })}
                                            >
                                              <Trophy className="h-4 w-4 mr-2 text-yellow-500" />
                                              Puntajes
                                            </Button>
                                          )}
                                          {/* Materiales del bloque */}
                                          {bloque.id && (
                                            <MaterialesBloque
                                              bloqueId={bloque.id}
                                              bloqueNombre={bloque.nombre}
                                              readonly={false}
                                            />
                                          )}
                                        </div>
                                      </CollapsibleContent>
                                    </div>
                                  </Collapsible>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Participantes: sub-pestañas para que los externos (la mayoría en
            eventos abiertos) no queden escondidos debajo de la lista de scouts */}
        <TabsContent value="participantes">
          <Tabs
            value={subTabParticipantes}
            onValueChange={(v) => {
              subTabElegidoPorUsuario.current = true;
              setSubTabParticipantes(v as 'scouts' | 'externos');
            }}
          >
            {/* Selector con estilo propio (no igual a las pestañas principales) para que se note */}
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">¿Qué participantes quieres ver?</span>
              <TabsList className="h-auto p-1 grid grid-cols-2 w-full sm:inline-grid sm:w-auto rounded-lg border bg-muted/60">
                <TabsTrigger
                  value="scouts"
                  className="gap-2 px-4 py-2 data-[state=active]:bg-white data-[state=active]:shadow-sm"
                >
                  <Users className="h-4 w-4" />
                  Scouts del grupo
                  <Badge variant="secondary">{actividad.participantes.length}</Badge>
                </TabsTrigger>
                <TabsTrigger
                  value="externos"
                  className="gap-2 px-4 py-2 data-[state=active]:bg-white data-[state=active]:shadow-sm"
                >
                  <Tent className="h-4 w-4" />
                  Externos (otros grupos)
                  <Badge variant="secondary">{externos.cargando ? '…' : totalExternos}</Badge>
                </TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="scouts">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Scouts del grupo</CardTitle>
                <CardDescription>
                  {actividad.participantes.length} inscritos • {participantesConfirmados} confirmados
                </CardDescription>
              </div>
              <div className="flex gap-2">
                {actividad.participantes.some(p => !p.monto_pagado || p.monto_pagado === 0) && 
                  puedeEliminar('actividades_exterior') && (
                  <Button 
                    variant="outline" 
                    className="text-red-600 border-red-300 hover:bg-red-50"
                    onClick={handleEliminarNoPagados}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Eliminar No Pagados ({actividad.participantes.filter(p => !p.monto_pagado || p.monto_pagado === 0).length})
                  </Button>
                )}
                {tienePermisoAireLibre('inscribir_participantes') && (
                  <Button onClick={() => setShowParticipantesDialog(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Inscribir Scouts
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {actividad.participantes.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Sin participantes</h3>
                  <p className="text-muted-foreground mb-4">
                    Inscribe a los scouts que participarán en esta actividad
                  </p>
                  {tienePermisoAireLibre('inscribir_participantes') && (
                    <Button onClick={() => setShowParticipantesDialog(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Inscribir Scouts
                    </Button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-2 font-medium">Scout</th>
                        <th className="text-left py-3 px-2 font-medium">Patrulla</th>
                        <th className="text-center py-3 px-2 font-medium">Confirmado</th>
                        <th className="text-center py-3 px-2 font-medium">Autorización</th>
                        <th className="text-right py-3 px-2 font-medium">Pago</th>
                        <th className="py-3 px-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {actividad.participantes.map(p => (
                        <tr key={p.id} className="border-b hover:bg-muted/50">
                          <td className="py-3 px-2">
                            <div>
                              <p className="font-medium">{p.scout_nombre}</p>
                              <p className="text-xs text-muted-foreground">{p.codigo_asociado}</p>
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            {tienePermisoAireLibre('inscribir_participantes') ? (
                              // Un clic sobre la patrulla actual para cambiarla
                              <MenuAsignar
                                destinos={patrullasDelGrupo}
                                actualId={p.patrulla_actividad_id ?? null}
                                onMover={(destino) => moverScout(p, destino)}
                                trigger={
                                  <button
                                    type="button"
                                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-sm hover:bg-muted"
                                    aria-label={`Patrulla de ${p.scout_nombre}: cambiar`}
                                  >
                                    {nombrePatrullaGrupo(p.patrulla_actividad_id) ?? (
                                      <span className="text-muted-foreground">Sin patrulla</span>
                                    )}
                                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                  </button>
                                }
                              />
                            ) : (
                              nombrePatrullaGrupo(p.patrulla_actividad_id) ?? <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td 
                            className="py-3 px-2 text-center cursor-pointer hover:bg-muted/80 transition-colors"
                            onClick={() => handleToggleConfirmado(p)}
                            title={p.confirmado ? 'Clic para desconfirmar' : 'Clic para confirmar'}
                          >
                            {p.confirmado ? (
                              <CheckCircle className="h-5 w-5 text-green-500 mx-auto" />
                            ) : (
                              <div className="h-5 w-5 border-2 border-gray-300 rounded-full mx-auto hover:border-green-400" />
                            )}
                          </td>
                          <td className="py-3 px-2 text-center">
                            <Badge 
                              variant={
                                p.estado_autorizacion === 'FIRMADA' ? 'default' :
                                p.estado_autorizacion === 'RECIBIDA' ? 'secondary' :
                                p.estado_autorizacion === 'ENVIADA' ? 'secondary' :
                                p.estado_autorizacion === 'RECHAZADA' ? 'destructive' :
                                'outline'
                              }
                              className={tienePermisoAireLibre('gestionar_autorizaciones') 
                                ? "cursor-pointer hover:opacity-80 transition-opacity" 
                                : ""}
                              onClick={() => tienePermisoAireLibre('gestionar_autorizaciones') && handleGestionarAutorizacion(p)}
                            >
                              {p.estado_autorizacion === 'FIRMADA' ? '✅' : 
                               p.estado_autorizacion === 'RECIBIDA' ? '📥' :
                               p.estado_autorizacion === 'ENVIADA' ? '📤' :
                               p.estado_autorizacion === 'RECHAZADA' ? '❌' :
                               p.estado_autorizacion === 'EXONERADA' ? '🛡️' : '⏳'}{' '}
                              {p.estado_autorizacion || 'PENDIENTE'}
                            </Badge>
                            {p.autorizacion_aceptada_at && (
                              <p
                                className="text-[11px] text-muted-foreground mt-1"
                                title={p.autorizacion_aceptada_nombre ? `Aceptado por ${p.autorizacion_aceptada_nombre}` : undefined}
                              >
                                👪 Aceptó en portal · {new Date(p.autorizacion_aceptada_at).toLocaleDateString('es-PE')}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-2 text-right">
                            <div>
                              {/* Mostrar monto a pagar del participante */}
                              <p className={`font-medium ${p.pagado_completo ? 'text-green-600' : ''}`}>
                                {formatMonto(p.monto_a_pagar ?? actividad.costo_por_participante)}
                              </p>
                              {/* Estado del pago */}
                              {p.pagado_completo ? (
                                <p className="text-xs text-green-600">✓ Pagado</p>
                              ) : (p.monto_pagado || 0) > 0 ? (
                                <p className="text-xs text-muted-foreground">
                                  Pagado: {formatMonto(p.monto_pagado || 0)}
                                </p>
                              ) : (
                                <p className="text-xs text-muted-foreground">Pendiente</p>
                              )}
                              {(p.monto_pagado || 0) > 0 && (p.metodo_pago || p.pago_origen === 'PORTAL_PADRES') && (
                                <p className="text-[11px] text-muted-foreground flex items-center justify-end gap-1">
                                  {p.pago_origen === 'PORTAL_PADRES' && (
                                    <span className="px-1.5 rounded bg-blue-100 text-blue-700 font-medium">Padre</span>
                                  )}
                                  {p.metodo_pago}
                                  {p.comprobante_pago && (
                                    <a
                                      href={p.comprobante_pago}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-600 hover:underline"
                                      title="Ver comprobante"
                                    >
                                      🧾
                                    </a>
                                  )}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-1">
                              {tienePermisoAireLibre('gestionar_pagos') && (
                                <Button 
                                  size="sm" 
                                  variant={p.pagado_completo ? "outline" : "default"}
                                  className={p.pagado_completo ? "" : "bg-green-600 hover:bg-green-700"}
                                  onClick={() => handleRegistrarPago(p)}
                                >
                                  <span className="font-bold mr-1">S/</span>
                                  {p.pagado_completo ? 'Ver' : 'Pagar'}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleEditarParticipante(p)}
                                title="Editar monto y datos"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              {puedeEliminar('actividades_exterior') && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                  onClick={() => handleEliminarParticipante(p)}
                                  title="Eliminar participante"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
            </TabsContent>
            <TabsContent value="externos">
              <ParticipantesExternosCard actividadId={actividad.id} externos={externos} />
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* Tab Patrullas */}
        <TabsContent value="patrullas">
          <PatrullasTab
            actividadId={actividad.id}
            patrullas={actividad.patrullas_actividad || []}
            onRefresh={cargarActividad}
            onVerRanking={tienePermisoAireLibre('tab_puntajes') ? () => setActiveTab('puntajes') : undefined}
          />
        </TabsContent>

        {/* Tab Sub Campos */}
        <TabsContent value="subcampos">
          <SubCamposTab
            actividadId={actividad.id}
            patrullas={actividad.patrullas_actividad || []}
            onRefresh={() => {
              cargarActividad();
              configSubcampos.recargar(); // nuevos sub campos disponibles en Programa
            }}
            modo={configSubcampos.modo}
            onCambiarModo={configSubcampos.cambiarModo}
            juegosPorSubcampo={juegosPorSubcampo}
            totalJuegos={totalJuegos}
            staff={actividad.staff}
          />
        </TabsContent>

        {/* Tab Presupuesto - Dashboard Consolidado */}
        <TabsContent value="presupuesto">
          <PresupuestoDashboard
            actividadId={actividad.id}
            actividadNombre={actividad.nombre}
          />
        </TabsContent>

        {/* Tab Compras */}
        <TabsContent value="compras">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Compras Realizadas
                </CardTitle>
                <CardDescription>
                  Registro de gastos ejecutados de la actividad
                </CardDescription>
              </div>
              {tienePermisoAireLibre('registrar_compras') && (
                <Button onClick={handleNuevaCompra}>
                  <Plus className="h-4 w-4 mr-2" />
                  Registrar Compra
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {/* KPIs de compras */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Compras directas</p>
                  <p className="text-2xl font-bold text-primary">
                    {formatMonto(totalComprasDirectas)}
                  </p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Estimado</p>
                  <p className="text-2xl font-bold">
                    {formatMonto(totalPresupuesto)}
                  </p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Disponible</p>
                  <p className={`text-2xl font-bold ${disponible >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatMonto(disponible)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Estimado − gastado total ({formatMonto(totalGastado)})
                  </p>
                </div>
              </div>

              {/* Lista de compras */}
              {!actividad.compras || actividad.compras.length === 0 ? (
                <div className="text-center py-12">
                  <ShoppingCart className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-lg font-medium mb-2">No hay compras registradas</h3>
                  <p className="text-muted-foreground mb-4">
                    Registra las compras realizadas para llevar control del presupuesto ejecutado
                  </p>
                  {tienePermisoAireLibre('registrar_compras') && (
                    <Button onClick={handleNuevaCompra}>
                      <Plus className="h-4 w-4 mr-2" />
                      Registrar Primera Compra
                    </Button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-2">Fecha</th>
                        <th className="text-left py-3 px-2">Concepto</th>
                        <th className="text-left py-3 px-2">Proveedor</th>
                        <th className="text-right py-3 px-2">Monto</th>
                        <th className="text-center py-3 px-2">Comprobante</th>
                        <th className="text-center py-3 px-2">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {actividad.compras.map((compra) => (
                        <tr key={compra.id} className="border-b hover:bg-muted/50">
                          <td className="py-3 px-2">
                            {new Date(compra.fecha_compra).toLocaleDateString('es-PE', {
                              day: '2-digit',
                              month: 'short'
                            })}
                          </td>
                          <td className="py-3 px-2">
                            <p className="font-medium">{compra.concepto}</p>
                            {compra.descripcion && (
                              <p className="text-xs text-muted-foreground">{compra.descripcion}</p>
                            )}
                          </td>
                          <td className="py-3 px-2 text-muted-foreground">
                            {compra.proveedor || '-'}
                          </td>
                          <td className="py-3 px-2 text-right font-medium">
                            {formatMonto(compra.monto_total)}
                          </td>
                          <td className="py-3 px-2 text-center">
                            {compra.comprobante_url ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => window.open(compra.comprobante_url, '_blank')}
                              >
                                <FileText className="h-4 w-4 mr-1" />
                                Ver
                              </Button>
                            ) : (
                              <Badge variant="outline" className="text-xs">
                                {compra.tipo_comprobante}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-2 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => handleEditarCompra(compra)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                onClick={async () => {
                                  if (confirm(`¿Eliminar compra "${compra.concepto}"?`)) {
                                    try {
                                      await ActividadesExteriorService.eliminarCompra(compra.id);
                                      toast.success('Compra eliminada');
                                      cargarActividad();
                                    } catch (error: any) {
                                      toast.error(error.message || 'Error al eliminar');
                                    }
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold">
                        <td colSpan={3} className="py-3 px-2 text-right">Total Gastado:</td>
                        <td className="py-3 px-2 text-right text-primary">
                          {formatMonto(actividad.compras.reduce((sum, c) => sum + c.monto_total, 0))}
                        </td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Menú */}
        <TabsContent value="menu">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Utensils className="h-5 w-5" />
                  Menú
                </CardTitle>
                <CardDescription>Planificación de comidas</CardDescription>
              </div>
              <Button onClick={handleNuevoMenu}>
                <Plus className="h-4 w-4 mr-2" />
                Agregar Comida
              </Button>
            </CardHeader>
            <CardContent>
              {actividad.menu.length === 0 ? (
                <div className="text-center py-12">
                  <Utensils className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Sin menú planificado</h3>
                  <p className="text-muted-foreground mb-4">
                    Planifica las comidas para cada día de la actividad
                  </p>
                  <Button onClick={handleNuevoMenu}>
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar Comida
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Agrupar por día */}
                  {Array.from(new Set(actividad.menu.map(m => m.dia))).sort().map(dia => (
                    <div key={dia}>
                      <h4 className="font-semibold mb-3 text-lg border-b pb-2">📅 Día {dia}</h4>
                      <div className="space-y-3">
                        {actividad.menu
                          .filter(m => m.dia === dia)
                          .map(item => {
                            const comidaInfo = TIPOS_COMIDA_ACTIVIDAD.find(c => c.value === item.tipo_comida);
                            return (
                              <Collapsible key={item.id}>
                                <Card className="group">
                                  <CollapsibleTrigger asChild>
                                    <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors py-3">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                          <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center text-lg">
                                            {comidaInfo?.emoji || '🍽️'}
                                          </div>
                                          <div>
                                            <p className="font-semibold">{item.nombre_plato}</p>
                                            <p className="text-sm text-muted-foreground">
                                              {comidaInfo?.label}
                                              {item.responsable_cocina && ` • 👨‍🍳 ${item.responsable_cocina}`}
                                            </p>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleEditarMenu(item);
                                            }}
                                          >
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 text-destructive hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleEliminarMenu(item.id, item.nombre_plato);
                                            }}
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                          <ChevronDown className="h-5 w-5 text-muted-foreground" />
                                        </div>
                                      </div>
                                    </CardHeader>
                                  </CollapsibleTrigger>
                                  <CollapsibleContent>
                                    <CardContent className="pt-0">
                                      {item.descripcion && (
                                        <p className="text-sm text-muted-foreground mb-4 italic">
                                          {item.descripcion}
                                        </p>
                                      )}
                                      {/* Ingredientes del plato */}
                                      <IngredientesMenu
                                        menuId={item.id}
                                        menuNombre={item.nombre_plato}
                                        actividadId={actividad.id}
                                        readonly={false}
                                      />
                                    </CardContent>
                                  </CollapsibleContent>
                                </Card>
                              </Collapsible>
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Logística */}
        <TabsContent value="logistica">
          <LogisticaTab 
            actividadId={actividadId}
            readonly={false}
          />
        </TabsContent>

        {/* Tab Inventario */}
        <TabsContent value="inventario">
          <InventarioTab
            actividadId={actividadId}
            onRefresh={cargarActividad}
          />
        </TabsContent>

        {/* Tab Puntajes */}
        <TabsContent value="puntajes">
          {/* Forma de puntuar los juegos de esta actividad */}
          <div className="mb-6">
            <ConfigPuntaje
              modo={configSubcampos.modoPuntaje}
              puntosPorPuesto={configSubcampos.puntosPorPuesto}
              puedeEditar={puedeEditar('actividades_exterior')}
              onGuardar={async (modo, puntos) => {
                const ok = await configSubcampos.configurarPuntaje(modo, puntos);
                if (ok) cargarActividad(); // los resultados se recalculan en la BD
                return ok;
              }}
            />
          </div>
          {configSubcampos.subcampos.length > 0 && (
            <div className="mb-6">
              <RankingSubcampos
                actividadId={actividad.id}
                modo={configSubcampos.modo}
                puntajes={actividad.puntajes}
                asignaciones={configSubcampos.subcampoDeJuego}
              />
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-yellow-500" />
                  Ranking de Patrullas
                </CardTitle>
                <CardDescription>
                  Registra puntajes desde el bloque correspondiente en la pestaña "Programa".
                </CardDescription>
              </CardHeader>
              <CardContent>
                {rankingSorted.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No hay puntajes registrados
                  </p>
                ) : (
                  <div className="space-y-4">
                    {rankingSorted.map(([id, data], index) => (
                      <div key={id} className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold ${
                          index === 0 ? 'bg-yellow-100 text-yellow-700' :
                          index === 1 ? 'bg-gray-200 text-gray-700' :
                          index === 2 ? 'bg-orange-100 text-orange-700' :
                          'bg-muted text-muted-foreground'
                        }`}>
                          {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold">{data.nombre}{etiquetaGrupoRanking(id)}</p>
                        </div>
                        <p className="text-2xl font-bold">{data.total}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Historial de Puntajes</CardTitle>
              </CardHeader>
              <CardContent>
                {actividad.puntajes.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No hay puntajes registrados
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {actividad.puntajes.map(p => (
                      <div key={p.id} className="flex items-center justify-between p-2 border-b group">
                        <div>
                          <p className="font-medium">{p.patrulla_nombre}</p>
                          <p className="text-xs text-muted-foreground">
                            {p.observaciones || p.bloque_nombre || 'Sin detalle'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={p.puntaje > 0 ? 'default' : 'destructive'}>
                            {p.puntaje > 0 ? '+' : ''}{p.puntaje}
                          </Badge>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => handleEliminarPuntaje(p.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Reportes */}
        <TabsContent value="reportes">
          <ReportesTab
            actividad={actividad}
            pagosExternos={externos.pagos}
          />
        </TabsContent>
      </Tabs>

      {/* Dialog de confirmación para eliminar actividad */}
      <AlertDialog open={showEliminarDialog} onOpenChange={setShowEliminarDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-500" />
              Eliminar Actividad
            </AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar la actividad{' '}
              <strong>"{actividad?.nombre}"</strong>?
              <br /><br />
              Esta acción eliminará permanentemente:
              <ul className="list-disc list-inside mt-2 text-left">
                <li>Todos los programas y bloques</li>
                <li>Lista de participantes ({actividad?.participantes.length || 0})</li>
                <li>Presupuesto ({actividad?.presupuesto.length || 0} items)</li>
                <li>Menú planificado</li>
                <li>Puntajes registrados</li>
              </ul>
              <br />
              <strong>Esta acción no se puede deshacer.</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleEliminarActividad}
              disabled={eliminando}
              className="bg-red-600 hover:bg-red-700"
            >
              {eliminando ? 'Eliminando...' : 'Eliminar Actividad'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialogs CRUD */}
      <NuevoProgramaDialog
        open={showProgramaDialog}
        onOpenChange={(open) => {
          setShowProgramaDialog(open);
          if (!open) setProgramaEditar(null);
        }}
        actividadId={actividadId}
        fechaInicio={actividad.fecha_inicio}
        fechaFin={actividad.fecha_fin}
        onSuccess={cargarActividad}
        programaEditar={programaEditar}
        staff={actividad.staff}
        jefeDeJuego={jefeDeJuegoFuera(programaEditar?.id)}
      />

      <InscribirParticipantesDialog
        open={showParticipantesDialog}
        onOpenChange={setShowParticipantesDialog}
        actividadId={actividadId}
        participantesActuales={actividad.participantes.map(p => p.scout_id)}
        onSuccess={cargarActividad}
      />

      <NuevoMenuDialog
        open={showMenuDialog}
        onOpenChange={setShowMenuDialog}
        actividadId={actividadId}
        diasActividad={diasActividad}
        onSuccess={cargarActividad}
      />

      {bloqueParaPuntaje && (
        <RegistrarPuntajeDialog
          open={!!bloqueParaPuntaje}
          onOpenChange={(open) => !open && setBloqueParaPuntaje(null)}
          actividadId={actividadId}
          bloqueId={bloqueParaPuntaje.id}
          bloqueNombre={bloqueParaPuntaje.nombre}
          onSuccess={cargarActividad}
          modoPuntaje={configSubcampos.modoPuntaje}
          puntosPorPuesto={configSubcampos.puntosPorPuesto}
        />
      )}

      <AgregarStaffDialog
        open={showStaffDialog}
        onOpenChange={setShowStaffDialog}
        actividadId={actividadId}
        onSuccess={cargarActividad}
      />

      <SubirDocumentoDialog
        open={showDocumentoDialog}
        onOpenChange={setShowDocumentoDialog}
        actividadId={actividadId}
        onSuccess={cargarActividad}
      />

      <RegistrarCompraDialog
        open={showCompraDialog}
        onOpenChange={(open) => {
          setShowCompraDialog(open);
          if (!open) setCompraEditar(null);
        }}
        actividadId={actividadId}
        presupuesto={actividad.presupuesto}
        onSuccess={cargarActividad}
      />

      <RegistrarPagoDialog
        open={showPagoDialog}
        onOpenChange={setShowPagoDialog}
        participante={participantePago}
        onSuccess={cargarActividad}
      />

      <GestionarAutorizacionDialog
        open={showAutorizacionDialog}
        onOpenChange={setShowAutorizacionDialog}
        participante={participanteAutorizacion}
        actividadId={actividadId}
        onSuccess={cargarActividad}
      />

      <EditarParticipanteDialog
        open={showEditarParticipanteDialog}
        onOpenChange={setShowEditarParticipanteDialog}
        participante={participanteEditar}
        costoDefault={actividad?.costo_por_participante}
        onSuccess={cargarActividad}
      />

      {/* Diálogo de editar actividad */}
      {actividad && (
        <NuevaActividadDialog
          open={showEditarActividadDialog}
          onOpenChange={setShowEditarActividadDialog}
          onSuccess={() => {
            cargarActividad();
            toast.success('Actividad actualizada correctamente');
          }}
          actividadEditar={{
            id: actividad.id,
            nombre: actividad.nombre,
            tipo: actividad.tipo,
            estado: actividad.estado,
            descripcion: actividad.descripcion,
            participacion_asistencia: actividad.participacion_asistencia,
            objetivo_general: actividad.objetivo_general,
            objetivos_especificos: actividad.objetivos_especificos,
            ods_seleccionados: actividad.ods_seleccionados,
            cronograma_semanas: actividad.cronograma_semanas,
            cronograma_actividades: actividad.cronograma_actividades,
            fecha_inicio: actividad.fecha_inicio,
            fecha_fin: actividad.fecha_fin,
            hora_concentracion: actividad.hora_concentracion,
            punto_encuentro_id: actividad.punto_encuentro_id,
            ubicacion: actividad.ubicacion,
            lugar_detalle: actividad.lugar_detalle,
            imagen_ubicacion_url: actividad.imagen_ubicacion_url,
            costo_por_participante: actividad.costo_por_participante,
            equipamiento_obligatorio: actividad.equipamiento_obligatorio,
            equipamiento_opcional: actividad.equipamiento_opcional,
            recomendaciones: actividad.recomendaciones,
            staff: actividad.staff,
            riesgo_evaluacion: actividad.riesgo_evaluacion,
            riesgo_protocolo: actividad.riesgo_protocolo,
          }}
        />
      )}
    </div>
  );
};

export default ActividadDetalle;
