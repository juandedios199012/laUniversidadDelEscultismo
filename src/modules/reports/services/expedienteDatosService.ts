/**
 * Carga TODA la información de una actividad de Aire Libre (las 11 pestañas)
 * con las mismas RPCs que usa cada pestaña. Fuente única del expediente en
 * PDF (expedienteActividadService.ts) y en Excel (expedienteExcelService.ts):
 * un campo nuevo se carga aquí una sola vez.
 *
 * Cada carga es opcional: lo que el usuario no puede ver (permisos) o falla
 * queda como { ok: false } y cada salida lo reporta en su sección.
 */

import {
  ActividadesExteriorService,
  type ActividadExteriorCompleta,
  type IngredienteMenu,
  type MaterialBloque,
  type PagoParticipante,
} from '@/services/actividadesExteriorService';
import { CategoriasItemService, RubrosService, etiquetaCatalogo } from '@/services/rubrosService';
import { ModalidadesService } from '@/services/modalidadesService';
import {
  FinanzasActividadService,
  LiquidacionActividadService,
  type GastoAplicable,
} from '@/services/finanzasActividadService';
import { ParticipantesExternosService } from '@/services/participantesExternosService';
import { SubcamposService } from '@/services/subcamposService';

/** Resultado de una carga opcional. */
export type Carga<T> = { ok: true; valor: T } | { ok: false };

const cargar = <T,>(p: Promise<T>): Promise<Carga<T>> =>
  p.then((valor) => ({ ok: true as const, valor })).catch((e) => {
    console.warn('[Expediente] carga omitida:', e instanceof Error ? e.message : e);
    return { ok: false as const };
  });

/** Carga una lista por cada id; null = esa lista no se pudo cargar. */
const porId = <T,>(ids: string[], fn: (id: string) => Promise<T[]>): Promise<Map<string, T[] | null>> =>
  Promise.all(ids.map((id) => fn(id).then((l) => [id, l] as const).catch(() => [id, null] as const)))
    .then((pares) => new Map(pares));

type R<F extends (...a: never[]) => Promise<unknown>> = Awaited<ReturnType<F>>;

export interface DatosExpediente {
  actividad: ActividadExteriorCompleta;
  externos: Carga<R<typeof ParticipantesExternosService.listar>>;
  pagosExternos: Carga<R<typeof ParticipantesExternosService.listarPagos>>;
  configSubcampos: Carga<R<typeof SubcamposService.obtenerConfig>>;
  subcampos: Carga<R<typeof ActividadesExteriorService.listarSubcampos>>;
  rankingSubcampos: Carga<R<typeof SubcamposService.ranking>>;
  rankingPatrullas: Carga<R<typeof ActividadesExteriorService.rankingPatrullasActividad>>;
  caja: Carga<R<typeof FinanzasActividadService.obtenerCaja>>;
  fondos: Carga<R<typeof FinanzasActividadService.listarFondos>>;
  aportes: Carga<R<typeof FinanzasActividadService.listarAportes>>;
  liquidacion: Carga<R<typeof LiquidacionActividadService.obtenerEstado>>;
  dashPresupuesto: Carga<R<typeof ActividadesExteriorService.obtenerDashboardPresupuesto>>;
  detallePresupuesto: Carga<R<typeof ActividadesExteriorService.obtenerDetallePresupuesto>>;
  comprasAnuladas: Carga<R<typeof ActividadesExteriorService.listarComprasAnuladas>>;
  logistica: Carga<R<typeof ActividadesExteriorService.listarLogistica>>;
  inventario: Carga<R<typeof ActividadesExteriorService.listarInventario>>;
  dashInventario: Carga<R<typeof ActividadesExteriorService.dashboardInventario>>;
  /** menú → ingredientes */
  ingredientes: Map<string, IngredienteMenu[] | null>;
  /** bloque → materiales */
  materiales: Map<string, MaterialBloque[] | null>;
  /** participante → historial de pagos */
  pagosScouts: Map<string, PagoParticipante[] | null>;
  /** donación con destino → gastos que financia (aplicado_aqui > 0) */
  gastosDonacion: Map<string, GastoAplicable[] | null>;
  /** Nombres visibles de los catálogos (incluye inactivos: datos antiguos). */
  etiquetas: {
    rubro: (codigo?: string | null) => string;
    categoriaLogistica: (codigo?: string | null) => string;
    categoriaMaterial: (codigo?: string | null) => string;
    modalidad: (codigo?: string | null) => string;
    /** persona_id del staff → nombre */
    persona: (personaId?: string | null) => string;
    /** id de sub campo → nombre */
    subcampo: (id?: string | null) => string;
    /** bloque (juego) → nombre de su sub campo */
    subcampoDeJuego: (bloqueId?: string | null) => string;
  };
}

export async function cargarDatosExpediente(actividadId: string): Promise<DatosExpediente> {
  const actividad = await ActividadesExteriorService.obtenerActividad(actividadId);
  const bloquesIds = actividad.programas.flatMap((p) => p.bloques.map((b) => b.id).filter((id): id is string => !!id));

  const [
    externos, pagosExternos, configSubcampos, subcampos, rankingSubcampos, rankingPatrullas,
    caja, fondos, aportes, liquidacion, dashPresupuesto, detallePresupuesto, comprasAnuladas,
    logistica, inventario, dashInventario, rubros, categoriasLog, categoriasMat, modalidades,
    ingredientes, materiales, pagosScouts,
  ] = await Promise.all([
    cargar(ParticipantesExternosService.listar(actividadId)),
    cargar(ParticipantesExternosService.listarPagos(actividadId)),
    cargar(SubcamposService.obtenerConfig(actividadId)),
    cargar(ActividadesExteriorService.listarSubcampos(actividadId)),
    cargar(SubcamposService.ranking(actividadId)),
    cargar(ActividadesExteriorService.rankingPatrullasActividad(actividadId)),
    cargar(FinanzasActividadService.obtenerCaja(actividadId)),
    cargar(FinanzasActividadService.listarFondos(actividadId)),
    cargar(FinanzasActividadService.listarAportes(actividadId)),
    cargar(LiquidacionActividadService.obtenerEstado(actividadId)),
    cargar(ActividadesExteriorService.obtenerDashboardPresupuesto(actividadId)),
    cargar(ActividadesExteriorService.obtenerDetallePresupuesto(actividadId)),
    cargar(ActividadesExteriorService.listarComprasAnuladas(actividadId)),
    cargar(ActividadesExteriorService.listarLogistica(actividadId)),
    cargar(ActividadesExteriorService.listarInventario(actividadId)),
    cargar(ActividadesExteriorService.dashboardInventario(actividadId)),
    RubrosService.listar(false).catch(() => []),
    CategoriasItemService.listar('LOGISTICA').catch(() => []),
    CategoriasItemService.listar('MATERIAL').catch(() => []),
    ModalidadesService.listar().catch(() => []),
    porId(actividad.menu.map((m) => m.id), (id) => ActividadesExteriorService.listarIngredientesMenu(id)),
    porId(bloquesIds, (id) => ActividadesExteriorService.listarMaterialesBloque(id)),
    porId(actividad.participantes.map((p) => p.id), (id) => ActividadesExteriorService.listarPagosParticipante(id)),
  ]);

  const conDestino = fondos.ok ? fondos.valor.filter((f) => f.destino).map((f) => f.id) : [];
  const gastosDonacion = await porId(conDestino, (id) =>
    FinanzasActividadService.listarGastosAplicables(id).then((r) => r.gastos.filter((g) => g.aplicado_aqui > 0)));

  const staff = new Map(actividad.staff.map((s) => [s.persona_id, s.nombre]));
  const config = configSubcampos.ok ? configSubcampos.valor : null;
  const nombreSc = new Map((config?.subcampos ?? []).map((s) => [s.id, s.nombre]));

  return {
    actividad, externos, pagosExternos, configSubcampos, subcampos, rankingSubcampos, rankingPatrullas,
    caja, fondos, aportes, liquidacion, dashPresupuesto, detallePresupuesto, comprasAnuladas,
    logistica, inventario, dashInventario, ingredientes, materiales, pagosScouts, gastosDonacion,
    etiquetas: {
      rubro: (c) => etiquetaCatalogo(rubros, c),
      categoriaLogistica: (c) => etiquetaCatalogo(categoriasLog, c),
      categoriaMaterial: (c) => etiquetaCatalogo(categoriasMat, c),
      modalidad: (c) => (c ? modalidades.find((m) => m.codigo === c)?.descripcion ?? c : ''),
      persona: (id) => (id ? staff.get(id) ?? '' : ''),
      subcampo: (id) => (id ? nombreSc.get(id) ?? '' : ''),
      subcampoDeJuego: (id) => (id ? nombreSc.get(config?.subcampoDeJuego.get(id) ?? '') ?? '' : ''),
    },
  };
}
