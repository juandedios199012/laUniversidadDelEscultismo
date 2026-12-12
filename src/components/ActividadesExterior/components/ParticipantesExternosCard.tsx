/**
 * Participantes externos de una actividad, agrupados por patrulla
 * (Grupo Scout → Patrulla → Integrantes). Independiente de la lista de
 * scouts del grupo y del Anexo 3.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle, ArrowRightLeft, ChevronRight, Edit, GripVertical, MoreHorizontal, Plus, Search, Tent, Trash2, UserPlus, Users,
} from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import { usePermissions } from '@/contexts/PermissionsContext';
import { INTEGRANTES_SUGERIDOS } from '@/schemas/participanteExternoSchema';
import {
  ParticipantesExternosService,
  etiquetaGrupo,
  estadoPago,
  type ResumenPagoPatrulla,
  type GrupoScoutOpcion,
  type ParticipanteExterno,
  type PatrullaExterna,
} from '@/services/participantesExternosService';
import ParticipanteExternoDialog from '../dialogs/ParticipanteExternoDialog';
import PatrullaExternaDialog from '../dialogs/PatrullaExternaDialog';
import { MenuAsignar } from './MenuAsignar';
import PagosPatrullaDialog from '../dialogs/PagosPatrullaDialog';
import RegistrarPagoDialog from '../dialogs/RegistrarPagoDialog';

const ESTILO_ESTADO_PAGO = {
  PAGADO: { texto: 'Pagado', clase: 'border-green-400 text-green-700 bg-green-50' },
  PARCIAL: { texto: 'Parcial', clase: 'border-amber-400 text-amber-700 bg-amber-50' },
  PENDIENTE: { texto: 'Pendiente', clase: 'border-gray-300 text-gray-600' },
  SIN_MONTO: { texto: 'Sin monto', clase: 'border-gray-200 text-gray-400' },
} as const;
import type { ParticipantesExternosState } from '../hooks/useParticipantesExternos';
import { normalizarBusqueda as normalizar } from '@/utils/textoBusqueda';

interface Props {
  actividadId: string;
  /** Datos compartidos con el encabezado de la actividad (una sola carga). */
  externos: ParticipantesExternosState;
  /** Tras registrar/anular un pago: recarga la caja (Ingresos/Saldo de la cabecera). */
  onDineroCambio?: () => void;
}

const TODOS = '__todos__';
const SIN_INTEGRANTES: ParticipanteExterno[] = [];


const grupoDePatrulla = (p: PatrullaExterna) =>
  etiquetaGrupo({ region: p.grupo_region, numeral: p.grupo_numeral, nombre: p.grupo_nombre });

/** id de la zona "Sin patrulla" para arrastrar y soltar */
const ZONA_SIN_PATRULLA = '__sin_patrulla__';

// ---------------------------------------------------------------------------
// Zona donde se puede soltar un participante (una patrulla o "Sin patrulla")
// ---------------------------------------------------------------------------
function ZonaDestino({
  id,
  habilitada,
  className,
  children,
}: {
  id: string;
  habilitada: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: !habilitada });
  return (
    <div
      ref={setNodeRef}
      className={`${className ?? ''} transition-shadow ${isOver ? 'ring-2 ring-blue-500 ring-offset-1 bg-blue-50/40' : ''}`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tabla de integrantes (reutilizada por cada patrulla y por "Sin patrulla")
// ---------------------------------------------------------------------------
interface TablaProps {
  integrantes: ParticipanteExterno[];
  puedeGestionar: boolean;
  /** Patrullas a las que se puede mover un integrante ("Mover a…"). */
  destinos: PatrullaExterna[];
  onEditar: (p: ParticipanteExterno) => void;
  onEliminar: (p: ParticipanteExterno) => void;
  onMover: (p: ParticipanteExterno, patrullaId: string | null) => void;
}

interface FilaProps extends Omit<TablaProps, 'integrantes'> {
  p: ParticipanteExterno;
  numero: number;
}

function FilaIntegrante({ p, numero, puedeGestionar, destinos, onEditar, onEliminar, onMover }: FilaProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: p.id,
    disabled: !puedeGestionar,
  });

  return (
    <tr ref={setNodeRef} className={`border-b last:border-0 hover:bg-muted/50 ${isDragging ? 'opacity-40' : ''}`}>
      {puedeGestionar && (
        <td className="py-2 pl-1 w-6">
          {/* Manija: arrastrar solo desde aquí no interfiere con seleccionar texto o hacer clic */}
          <button
            type="button"
            className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground touch-none p-1 rounded"
            aria-label={`Arrastrar a ${p.nombres} ${p.apellidos} a otra patrulla`}
            title="Arrastrar a otra patrulla"
            {...listeners}
            {...attributes}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        </td>
      )}
      <td className="py-2 px-2 text-muted-foreground">{numero}</td>
      <td className="py-2 px-2">{p.nombres}</td>
      <td className="py-2 px-2">{p.apellidos}</td>
      <td className="py-2 px-2 font-mono">{p.dni}</td>
      <td className="py-2 px-2 text-center">{p.edad}</td>
      <td className="py-2 px-2 font-mono">{p.codigo_asociado || '—'}</td>
      <td className="py-2 px-2">
        {p.contacto_emergencia || <span className="text-amber-600">Falta completar</span>}
      </td>
      <td className="py-2 px-2 font-mono whitespace-nowrap">
        {p.contacto_telefono ? (
          <a href={`tel:${p.contacto_telefono}`} className="text-blue-600 hover:underline">
            {p.contacto_telefono}
          </a>
        ) : (
          <span className="text-amber-600 font-sans">Falta completar</span>
        )}
      </td>
      {puedeGestionar && (
        <td className="py-2 px-2">
          <div className="flex justify-end gap-1">
            {/* Alternativa sin arrastre (accesible y cómoda en pantallas táctiles) */}
            <MenuAsignar
              destinos={destinos.map((d) => ({ id: d.id, etiqueta: `${d.nombre} · ${grupoDePatrulla(d)}` }))}
              actualId={p.patrulla_actividad_id}
              onMover={(destino) => onMover(p, destino)}
              trigger={
                <Button size="sm" variant="ghost" title="Mover a otra patrulla" aria-label={`Mover a ${p.nombres} a otra patrulla`}>
                  <ArrowRightLeft className="h-4 w-4" />
                </Button>
              }
            />
            <Button size="sm" variant="ghost" onClick={() => onEditar(p)} title="Editar datos">
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-red-500 hover:text-red-700 hover:bg-red-50"
              onClick={() => onEliminar(p)}
              title="Eliminar"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </td>
      )}
    </tr>
  );
}

function TablaIntegrantes({ integrantes, ...resto }: TablaProps) {
  const { puedeGestionar } = resto;
  if (integrantes.length === 0) {
    return <p className="text-sm text-muted-foreground py-3 px-2">Sin integrantes.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-muted-foreground">
            {puedeGestionar && <th className="w-6" aria-label="Arrastrar" />}
            <th className="text-left py-2 px-2 font-medium w-10">#</th>
            <th className="text-left py-2 px-2 font-medium">Nombres</th>
            <th className="text-left py-2 px-2 font-medium">Apellidos</th>
            <th className="text-left py-2 px-2 font-medium">DNI</th>
            <th className="text-center py-2 px-2 font-medium">Edad</th>
            <th className="text-left py-2 px-2 font-medium">Código Asociado</th>
            <th className="text-left py-2 px-2 font-medium">Contacto Emergencia</th>
            <th className="text-left py-2 px-2 font-medium">Número de Contacto</th>
            {puedeGestionar && <th className="py-2 px-2" />}
          </tr>
        </thead>
        <tbody>
          {integrantes.map((p, i) => (
            <FilaIntegrante key={p.id} p={p} numero={i + 1} {...resto} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tarjeta principal
// ---------------------------------------------------------------------------
const ParticipantesExternosCard: React.FC<Props> = ({ actividadId, externos, onDineroCambio }) => {
  const { tienePermisoAireLibre } = usePermissions();
  const puedeGestionar = tienePermisoAireLibre('inscribir_participantes');
  const puedeGestionarPagos = tienePermisoAireLibre('gestionar_pagos');

  const { listado, pagos, cargando, recargar: cargar } = externos;
  // Los pagos de patrullas externas suman a la caja de la actividad
  const cargarConCaja = async () => {
    await cargar();
    onDineroCambio?.();
  };
  const pagoPorPatrulla = useMemo(
    () => new Map((pagos?.patrullas ?? []).map((r) => [r.patrulla_id, r])),
    [pagos],
  );
  // Patrulla cuyos pagos se ven / a la que se le registra un pago
  const [pagosDe, setPagosDe] = useState<string | null>(null);
  const [registrarPagoDe, setRegistrarPagoDe] = useState<ResumenPagoPatrulla | null>(null);
  const [grupos, setGrupos] = useState<GrupoScoutOpcion[]>([]);
  const [cargandoGrupos, setCargandoGrupos] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroGrupo, setFiltroGrupo] = useState(TODOS);
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());

  // Diálogos
  const [patrullaDialog, setPatrullaDialog] = useState<{ open: boolean; patrulla: PatrullaExterna | null }>({
    open: false,
    patrulla: null,
  });
  const [participanteDialog, setParticipanteDialog] = useState<{
    open: boolean;
    participante: ParticipanteExterno | null;
    patrullaInicial: string | null;
  }>({ open: false, participante: null, patrullaInicial: null });
  const [aEliminar, setAEliminar] = useState<ParticipanteExterno | null>(null);
  const [patrullaAEliminar, setPatrullaAEliminar] = useState<PatrullaExterna | null>(null);
  const [eliminarConIntegrantes, setEliminarConIntegrantes] = useState(false);
  const [arrastrando, setArrastrando] = useState<ParticipanteExterno | null>(null);

  // Arrastre: mouse (tras 6 px, para no confundir con un clic), táctil (mantener
  // presionado) y teclado (Espacio para tomar, flechas, Espacio para soltar)
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  );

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

  // Integrantes por patrulla (null = sin patrulla)
  const porPatrulla = useMemo(() => {
    const mapa = new Map<string | null, ParticipanteExterno[]>();
    for (const p of listado.participantes) {
      const k = p.patrulla_actividad_id;
      mapa.set(k, [...(mapa.get(k) ?? []), p]);
    }
    return mapa;
  }, [listado.participantes]);

  const gruposEnUso = useMemo(() => {
    const m = new Map<string, string>();
    listado.patrullas.forEach((p) => m.set(p.grupo_scout_id, grupoDePatrulla(p)));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [listado.patrullas]);

  const q = normalizar(busqueda.trim());
  const coincide = (p: ParticipanteExterno) =>
    normalizar(`${p.nombres} ${p.apellidos} ${p.dni} ${p.codigo_asociado ?? ''}`).includes(q);

  /** Patrullas visibles con sus integrantes ya filtrados. */
  const visibles = useMemo(() => {
    return listado.patrullas
      .filter((p) => filtroGrupo === TODOS || p.grupo_scout_id === filtroGrupo)
      .map((p) => {
        const integrantes = porPatrulla.get(p.id) ?? [];
        if (!q) return { patrulla: p, integrantes };
        const cabeceraCoincide = normalizar(`${p.nombre} ${grupoDePatrulla(p)}`).includes(q);
        return { patrulla: p, integrantes: cabeceraCoincide ? integrantes : integrantes.filter(coincide) };
      })
      .filter(({ patrulla, integrantes }) =>
        !q || integrantes.length > 0 || normalizar(`${patrulla.nombre} ${grupoDePatrulla(patrulla)}`).includes(q),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listado.patrullas, porPatrulla, filtroGrupo, q]);

  const sinPatrulla = useMemo(() => {
    const lista = porPatrulla.get(null) ?? [];
    return q ? lista.filter(coincide) : lista;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porPatrulla, q]);

  const toggle = (id: string) =>
    setAbiertas((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  // Acciones
  const abrirPatrulla = (patrulla: PatrullaExterna | null) => {
    if (grupos.length === 0) cargarGrupos();
    setPatrullaDialog({ open: true, patrulla });
  };

  const nombrePatrulla = (id: string | null) => {
    if (id === null) return '"Sin patrulla"';
    const pa = listado.patrullas.find((x) => x.id === id);
    return pa ? `${pa.nombre} · ${grupoDePatrulla(pa)}` : 'la patrulla';
  };

  /** Mueve SOLO la patrulla (sin editar datos) y ofrece deshacer. */
  const mover = async (p: ParticipanteExterno, destino: string | null, esDeshacer = false) => {
    if (destino === p.patrulla_actividad_id) return;
    try {
      const origen = await ParticipantesExternosService.mover(p.id, destino);
      await cargar();
      if (esDeshacer) {
        toast.success('Movimiento deshecho');
        return;
      }
      toast.success(`${p.nombres} ${p.apellidos} → ${nombrePatrulla(destino)}`, {
        action: {
          label: 'Deshacer',
          onClick: () => mover({ ...p, patrulla_actividad_id: destino }, origen, true),
        },
      });
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const onDragStart = (e: DragStartEvent) =>
    setArrastrando(listado.participantes.find((x) => x.id === e.active.id) ?? null);

  const onDragEnd = (e: DragEndEvent) => {
    setArrastrando(null);
    const p = listado.participantes.find((x) => x.id === e.active.id);
    if (!p || !e.over) return;
    const destino = e.over.id === ZONA_SIN_PATRULLA ? null : String(e.over.id);
    mover(p, destino);
  };

  const abrirParticipante = (participante: ParticipanteExterno | null, patrullaInicial: string | null) =>
    setParticipanteDialog({ open: true, participante, patrullaInicial });

  const confirmarEliminar = async () => {
    if (!aEliminar) return;
    try {
      await ParticipantesExternosService.eliminar(aEliminar.id);
      toast.success('Participante eliminado');
      await cargar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setAEliminar(null);
    }
  };

  const confirmarEliminarPatrulla = async () => {
    if (!patrullaAEliminar) return;
    try {
      await ParticipantesExternosService.eliminarPatrulla(patrullaAEliminar.id, eliminarConIntegrantes);
      toast.success(
        eliminarConIntegrantes ? 'Patrulla e integrantes eliminados' : 'Patrulla eliminada; integrantes en "Sin patrulla"',
      );
      await cargar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setPatrullaAEliminar(null);
      setEliminarConIntegrantes(false);
    }
  };

  // Referencia estable: el diálogo reinicia el formulario cuando cambia
  const patrullaDialogId = patrullaDialog.patrulla?.id;
  const integrantesDialog = useMemo(
    () => (patrullaDialogId ? (porPatrulla.get(patrullaDialogId) ?? SIN_INTEGRANTES) : SIN_INTEGRANTES),
    [patrullaDialogId, porPatrulla],
  );

  const total = listado.participantes.length;
  const integrantesPatrullaAEliminar = patrullaAEliminar ? (porPatrulla.get(patrullaAEliminar.id)?.length ?? 0) : 0;
  const hayBusqueda = q.length > 0 || filtroGrupo !== TODOS;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
        <div>
          <CardTitle>Participantes externos</CardTitle>
          <CardDescription>
            {gruposEnUso.length} grupos · {listado.patrullas.length} patrullas · {total} participantes
          </CardDescription>
        </div>
        {puedeGestionar && (
          <Button onClick={() => abrirPatrulla(null)}>
            <Plus className="h-4 w-4 mr-2" />
            Registrar patrulla
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {cargando ? (
          <p className="text-center text-muted-foreground py-8">Cargando…</p>
        ) : listado.patrullas.length === 0 && total === 0 ? (
          <div className="text-center py-10">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground mb-4">Aún no hay patrullas externas registradas.</p>
            {puedeGestionar && (
              <Button onClick={() => abrirPatrulla(null)}>
                <Plus className="h-4 w-4 mr-2" />
                Registrar la primera patrulla
              </Button>
            )}
          </div>
        ) : (
          <DndContext
            sensors={sensores}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDragCancel={() => setArrastrando(null)}
          >
          <div className="space-y-3">
            {puedeGestionar && listado.patrullas.length > 1 && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <GripVertical className="h-3.5 w-3.5" />
                Para cambiar de patrulla, arrastra desde ⠿ hasta otra patrulla (aunque esté cerrada) o usa
                <ArrowRightLeft className="h-3.5 w-3.5" /> "Mover a…".
              </p>
            )}
            {/* Filtros */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Buscar patrulla, nombre, DNI o código"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  aria-label="Buscar participantes externos"
                />
              </div>
              <Select value={filtroGrupo} onValueChange={setFiltroGrupo}>
                <SelectTrigger className="sm:w-72" aria-label="Filtrar por Grupo Scout">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos los grupos</SelectItem>
                  {gruposEnUso.map(([id, etiqueta]) => (
                    <SelectItem key={id} value={id}>{etiqueta}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Sin patrulla: registros previos, de patrullas eliminadas o soltados aquí.
                Mientras se arrastra se muestra siempre, para poder soltar en ella. */}
            {(sinPatrulla.length > 0 || arrastrando !== null) && filtroGrupo === TODOS && (
              <ZonaDestino
                id={ZONA_SIN_PATRULLA}
                habilitada={arrastrando?.patrulla_actividad_id !== null}
                className="rounded-md border border-amber-300 bg-amber-50/50"
              >
                <div className="flex items-center gap-2 px-3 py-2 text-amber-700 font-medium text-sm">
                  <AlertTriangle className="h-4 w-4" />
                  Sin patrulla · {sinPatrulla.length} participante(s). Arrástralos a una patrulla o usa "Mover a…".
                </div>
                {sinPatrulla.length > 0 && (
                  <div className="bg-white border-t">
                    <TablaIntegrantes
                      integrantes={sinPatrulla}
                      puedeGestionar={puedeGestionar}
                      destinos={listado.patrullas}
                      onEditar={(p) => abrirParticipante(p, null)}
                      onEliminar={setAEliminar}
                      onMover={mover}
                    />
                  </div>
                )}
              </ZonaDestino>
            )}

            {/* Patrullas */}
            {visibles.map(({ patrulla, integrantes }) => {
              const cantidad = porPatrulla.get(patrulla.id)?.length ?? 0;
              const fueraDeRango = cantidad < INTEGRANTES_SUGERIDOS.min || cantidad > INTEGRANTES_SUGERIDOS.max;
              const abierta = abiertas.has(patrulla.id) || (hayBusqueda && q.length > 0);
              return (
                <Collapsible key={patrulla.id} open={abierta} onOpenChange={() => toggle(patrulla.id)}>
                  <ZonaDestino
                    id={patrulla.id}
                    habilitada={arrastrando !== null && arrastrando.patrulla_actividad_id !== patrulla.id}
                    className="rounded-md border"
                  >
                    <div className="flex items-center gap-2 px-3 py-2">
                      <CollapsibleTrigger asChild>
                        <button
                          type="button"
                          className="flex flex-1 items-center gap-2 text-left min-w-0"
                          aria-label={`${abierta ? 'Contraer' : 'Expandir'} patrulla ${patrulla.nombre}`}
                        >
                          <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${abierta ? 'rotate-90' : ''}`} />
                          <Tent className="h-4 w-4 shrink-0 text-blue-600" />
                          <span className="font-medium truncate">{patrulla.nombre}</span>
                          <span className="text-sm text-muted-foreground truncate">· {grupoDePatrulla(patrulla)}</span>
                          <Badge
                            variant="outline"
                            className={`ml-auto shrink-0 ${fueraDeRango ? 'border-amber-400 text-amber-700' : ''}`}
                            title={
                              fueraDeRango
                                ? `Una patrulla suele tener de ${INTEGRANTES_SUGERIDOS.min} a ${INTEGRANTES_SUGERIDOS.max} integrantes`
                                : undefined
                            }
                          >
                            {fueraDeRango && <AlertTriangle className="h-3 w-3 mr-1" />}
                            {cantidad} integrante{cantidad === 1 ? '' : 's'}
                          </Badge>
                        </button>
                      </CollapsibleTrigger>
                      {(() => {
                        const r = pagoPorPatrulla.get(patrulla.id);
                        if (!r) return null;
                        const est = ESTILO_ESTADO_PAGO[estadoPago(r)];
                        return (
                          <button
                            type="button"
                            onClick={() => setPagosDe(patrulla.id)}
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium hover:opacity-80 ${est.clase}`}
                            title="Ver pagos de la patrulla"
                          >
                            S/ {Number(r.pagado).toFixed(2)} / {Number(r.total).toFixed(2)} · {est.texto}
                          </button>
                        );
                      })()}
                      {puedeGestionar && (
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Acción frecuente visible; editar/eliminar en menú (menos ruido y menos borrados por error) */}
                          <Button size="sm" variant="outline" onClick={() => abrirParticipante(null, patrulla.id)}>
                            <UserPlus className="h-4 w-4 sm:mr-1" />
                            <span className="hidden sm:inline">Integrante</span>
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="ghost" aria-label={`Más acciones de la patrulla ${patrulla.nombre}`}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setPagosDe(patrulla.id)}>
                                <span className="font-bold text-green-600 w-4 mr-2 text-center">S/</span>
                                Pagos
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => abrirPatrulla(patrulla)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Editar patrulla
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {/* Con pagos no se puede eliminar: el dinero recibido no se pierde */}
                              <DropdownMenuItem
                                className="text-red-600 focus:text-red-700"
                                disabled={(pagoPorPatrulla.get(patrulla.id)?.pagos.length ?? 0) > 0}
                                onClick={() => setPatrullaAEliminar(patrulla)}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Eliminar patrulla
                                {(pagoPorPatrulla.get(patrulla.id)?.pagos.length ?? 0) > 0 && (
                                  <span className="ml-1 text-xs">(tiene pagos)</span>
                                )}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                    <CollapsibleContent className="border-t">
                      <TablaIntegrantes
                        integrantes={integrantes}
                        puedeGestionar={puedeGestionar}
                        destinos={listado.patrullas}
                        onEditar={(p) => abrirParticipante(p, null)}
                        onEliminar={setAEliminar}
                        onMover={mover}
                      />
                    </CollapsibleContent>
                  </ZonaDestino>
                </Collapsible>
              );
            })}

            {visibles.length === 0 && sinPatrulla.length === 0 && (
              <p className="text-center text-muted-foreground py-6">Sin resultados.</p>
            )}
          </div>

          {/* Lo que se ve bajo el cursor mientras se arrastra */}
          <DragOverlay dropAnimation={null}>
            {arrastrando && (
              <div className="inline-flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm shadow-lg">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
                {arrastrando.nombres} {arrastrando.apellidos}
              </div>
            )}
          </DragOverlay>
          </DndContext>
        )}
      </CardContent>

      {puedeGestionar && (
        <>
          <PatrullaExternaDialog
            open={patrullaDialog.open}
            onOpenChange={(open) => setPatrullaDialog((d) => ({ ...d, open }))}
            actividadId={actividadId}
            patrulla={patrullaDialog.patrulla}
            integrantesActuales={integrantesDialog}
            grupos={grupos}
            cargandoGrupos={cargandoGrupos}
            recargarGrupos={cargarGrupos}
            onSaved={cargar}
          />
          <ParticipanteExternoDialog
            open={participanteDialog.open}
            onOpenChange={(open) => setParticipanteDialog((d) => ({ ...d, open }))}
            actividadId={actividadId}
            participante={participanteDialog.participante}
            patrullas={listado.patrullas}
            patrullaInicial={participanteDialog.patrullaInicial}
            onSaved={cargar}
          />
        </>
      )}

      {/* Pagos de la patrulla */}
      <PagosPatrullaDialog
        open={pagosDe !== null}
        onOpenChange={(o) => !o && setPagosDe(null)}
        resumen={pagosDe ? pagoPorPatrulla.get(pagosDe) ?? null : null}
        costoPorParticipante={pagos?.costo_por_participante ?? 0}
        puedeGestionar={puedeGestionarPagos}
        onRegistrarPago={() => setRegistrarPagoDe(pagosDe ? pagoPorPatrulla.get(pagosDe) ?? null : null)}
        onCambio={cargarConCaja}
      />
      {/* Mismo diálogo de pago que los scouts, adaptado a la patrulla (DRY) */}
      <RegistrarPagoDialog
        open={registrarPagoDe !== null}
        onOpenChange={(o) => !o && setRegistrarPagoDe(null)}
        participante={
          registrarPagoDe && {
            id: registrarPagoDe.patrulla_id,
            scout_id: '',
            scout_nombre: `Patrulla ${registrarPagoDe.nombre}`,
            scout_codigo: `${registrarPagoDe.grupo_nombre} · ${registrarPagoDe.integrantes} integrantes`,
            monto_a_pagar: Number(registrarPagoDe.total),
            monto_pagado: Number(registrarPagoDe.pagado),
            pagado_completo: estadoPago(registrarPagoDe) === 'PAGADO',
          }
        }
        registrar={(id, pago) => ParticipantesExternosService.registrarPagoPatrulla(id, pago)}
        carpetaVoucher="vouchers-pago/patrullas"
        onSuccess={cargarConCaja}
      />

      {/* Eliminar participante */}
      <AlertDialog open={aEliminar !== null} onOpenChange={(o) => !o && setAEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar participante?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará a {aEliminar?.nombres} {aEliminar?.apellidos} (DNI {aEliminar?.dni}) de esta actividad.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={confirmarEliminar}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Eliminar patrulla */}
      <AlertDialog
        open={patrullaAEliminar !== null}
        onOpenChange={(o) => {
          if (!o) {
            setPatrullaAEliminar(null);
            setEliminarConIntegrantes(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar la patrulla {patrullaAEliminar?.nombre}?</AlertDialogTitle>
            <AlertDialogDescription>
              {integrantesPatrullaAEliminar > 0
                ? `Sus ${integrantesPatrullaAEliminar} integrante(s) pasarán a "Sin patrulla", salvo que marques la opción de abajo.`
                : 'La patrulla no tiene integrantes.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {integrantesPatrullaAEliminar > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={eliminarConIntegrantes}
                onCheckedChange={(v) => setEliminarConIntegrantes(v === true)}
              />
              Eliminar también a los {integrantesPatrullaAEliminar} integrante(s)
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={confirmarEliminarPatrulla}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

export default ParticipantesExternosCard;
