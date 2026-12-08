/**
 * Dinero de una actividad de Aire Libre (migraciones 199, 200 y 205):
 * caja, capital (adelantos, préstamos, donaciones, otros), devoluciones,
 * donaciones con destino (fondos restringidos) y costo real.
 *
 * Todo se guarda en el libro de Finanzas del grupo (una sola fuente de
 * verdad); aquí solo se ve y se registra desde el contexto de la actividad.
 */
import { supabase } from '@/lib/supabase';
import { ActividadesExteriorService } from './actividadesExteriorService';
import { CATEGORIAS_INGRESO, type MetodoPago, type TipoPrestamistaPersona, type CategoriaFinanzas, type EstadoPrestamo } from './finanzasService';
import type { ResultadoCatalogo } from './rubrosService';

// ---------------------------------------------------------------------------
// Orígenes de ingreso (catálogo configurable, migración 201)
// ---------------------------------------------------------------------------
/**
 * Comportamiento de un origen: la parte CERRADA (define cómo se guarda y si
 * se devuelve). Los orígenes en sí (nombres) son configurables.
 */
export type ComportamientoOrigen = 'INGRESO' | 'PRESTAMO_PERSONA' | 'ADELANTO_TESORERIA';

export const COMPORTAMIENTOS_ORIGEN: { value: ComportamientoOrigen; label: string; devolvible: boolean; ayuda: string }[] = [
  { value: 'INGRESO', label: 'Ingreso (no se devuelve)', devolvible: false, ayuda: 'Donación, venta, rifa…' },
  { value: 'PRESTAMO_PERSONA', label: 'Préstamo de una persona (se devuelve)', devolvible: true, ayuda: 'Se pide quién presta' },
  { value: 'ADELANTO_TESORERIA', label: 'Adelanto de tesorería (se devuelve)', devolvible: true, ayuda: 'Lo presta la tesorería del grupo' },
];

export const esDevolvible = (c: ComportamientoOrigen | null | undefined): boolean =>
  !!COMPORTAMIENTOS_ORIGEN.find((x) => x.value === c)?.devolvible;

/** Categorías de Finanzas válidas para un origen de tipo INGRESO. */
export const CATEGORIAS_ORIGEN_INGRESO = CATEGORIAS_INGRESO.filter((c) =>
  (['DONACION', 'VENTA_PRODUCTOS', 'RIFAS', 'OTROS_INGRESOS'] as CategoriaFinanzas[]).includes(c.value));

export interface OrigenIngreso {
  id: string;
  codigo: string;
  descripcion: string;
  icono: string | null;
  ayuda: string | null;
  comportamiento: ComportamientoOrigen;
  categoria_finanzas: CategoriaFinanzas | null;
  activo: boolean;
  total_uso?: number;
}

export interface CajaActividad {
  ingresos: {
    total: number;
    cuotas_scouts: number;
    cuotas_externas: number;
    /** Total de capital (todos los orígenes). */
    capital: number;
    capital_por_origen: { id: string | null; nombre: string; icono: string | null; monto: number }[];
  };
  cuotas_esperadas: number;
  gastos: { total: number; compras: number; items: number };
  /** Devuelto de adelantos y préstamos (sale de la caja). */
  devoluciones: number;
  /** Sobrantes (+) y faltantes (−) de arqueo registrados al liquidar (206). */
  ajustes_arqueo: number;
  /** Ingresos − gastos − devoluciones ± ajustes de arqueo. */
  saldo: number;
  por_devolver: { total: number; tesoreria: number; personas: number };
  /** Donaciones con destino: lo no aplicado está comprometido. */
  restringido: {
    recibido: number;
    aplicado: number;
    por_aplicar: number;
    /** Saldo − por aplicar. Negativo = se usó dinero comprometido en otros gastos. */
    disponible_libre: number;
  };
  /** Desembolso + aportes en especie de terceros valorizados (cuenta de memoria). */
  costo_real: {
    desembolso: number;
    especie: number;
    especie_por_modalidad: { modalidad: string; icono: string | null; monto: number }[];
    aportes_sin_valorizar: number;
    total: number;
    participantes: number;
    por_participante: number | null;
  };
}

/** Acta de cierre (liquidación) de la actividad, migración 206. */
export interface LiquidacionActividad {
  id: string;
  actividad_id: string;
  /** Caja congelada al momento del cierre. */
  resumen: CajaActividad;
  saldo_sistema: number;
  saldo_contado: number;
  /** Contado − sistema: + sobrante, − faltante. */
  diferencia: number;
  observacion: string | null;
  destino_saldo: string | null;
  ajuste_transaccion_id: string | null;
  liquidado_por_nombre: string | null;
  liquidado_at: string;
}

export interface LiquidacionHistorial {
  id: string;
  liquidado_at: string;
  liquidado_por_nombre: string | null;
  saldo_sistema: number;
  saldo_contado: number;
  diferencia: number;
  reabierta_at: string;
  reabierta_por_nombre: string | null;
  motivo_reapertura: string;
}

export interface EstadoLiquidacion {
  estado_actividad: string;
  /** Solo una actividad FINALIZADA o CANCELADA se liquida. */
  puede_liquidar: boolean;
  vigente: LiquidacionActividad | null;
  historial: LiquidacionHistorial[];
  /** Revisiones previas al cierre: avisan, no bloquean. */
  revision: {
    saldo_sistema: number;
    cuotas_pendientes: number;
    por_devolver: number;
    donaciones_por_aplicar: number;
    aportes_sin_valorizar: number;
  };
}

/** Destino de una donación restringida y su avance. */
export interface DestinoFondo {
  destino: string;
  rubro_id: string | null;
  rubro_nombre: string | null;
  rubro_icono: string | null;
  aplicado: number;
  por_aplicar: number;
  /** Cantidad de gastos aplicados. */
  gastos: number;
}

/** Gasto de la actividad que se puede financiar con una donación con destino. */
export interface GastoAplicable {
  id: string;
  concepto: string;
  fecha: string;
  proveedor: string | null;
  tipo: string;
  rubro_nombre: string | null;
  rubro_icono: string | null;
  monto: number;
  aplicado_aqui: number;
  /** Si ya lo financia otra donación con destino. */
  aplicado_otra: { monto: number; concepto: string } | null;
}

/** Ítem recibido como aporte en especie de terceros (donado o prestado). */
export interface AporteEspecie {
  tipo_item: 'logistica' | 'material' | 'ingrediente';
  item_id: string;
  concepto: string;
  seccion: string;
  cantidad: number;
  unidad: string;
  aportante: string | null;
  modalidad: string;
  modalidad_icono: string | null;
  valor_referencial_unitario: number | null;
  valor_total: number | null;
  /** Constancias adjuntas (opcionales). */
  constancias: number;
}

export interface DevolucionFondo {
  id: string;
  monto: number;
  fecha: string;
  metodo_pago: MetodoPago;
  notas?: string | null;
  comprobante_url?: string | null;
}

export interface FondoActividad {
  id: string;
  origen_id: string | null;
  origen_nombre: string;
  origen_icono: string | null;
  comportamiento: ComportamientoOrigen | null;
  concepto: string;
  monto: number;
  fecha: string;
  metodo_pago: MetodoPago;
  numero_operacion?: string | null;
  notas?: string | null;
  /** Prestamista, donante o quien aportó. */
  contraparte?: string | null;
  comprobante_url?: string | null;
  /** Solo donaciones con destino; null = libre (caja común). */
  destino: DestinoFondo | null;
  prestamo: null | {
    id: string;
    estado: EstadoPrestamo;
    monto_devuelto: number;
    saldo_pendiente: number;
    fecha_vencimiento?: string | null;
    devoluciones: DevolucionFondo[];
  };
}

export interface NuevoFondo {
  origen_id: string;
  monto: number;
  fecha: string;
  metodo_pago: MetodoPago;
  concepto?: string;
  numero_operacion?: string;
  notas?: string;
  /** Solo INGRESO: quién aporta (opcional). */
  proveedor_beneficiario?: string;
  /** Solo PRESTAMO_PERSONA. */
  prestamista_nombre?: string;
  prestamista_tipo?: TipoPrestamistaPersona;
  fecha_vencimiento?: string;
  comprobante_url?: string;
  comprobante_nombre?: string;
}

export interface NuevaDevolucion {
  monto: number;
  fecha: string;
  metodo_pago: MetodoPago;
  numero_operacion?: string;
  notas?: string;
  /** Opcional: se pide, no se exige. */
  comprobante_url?: string;
  comprobante_nombre?: string;
}

/** Llama a una RPC con respuesta { success, error } y lanza un error legible. */
async function rpc<T>(fn: string, params: Record<string, unknown>, mensajeFallo: string): Promise<T> {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    console.error(`[${fn}]`, error.code);
    throw new Error(mensajeFallo);
  }
  if (!data?.success) throw new Error(data?.error || mensajeFallo);
  return data as T;
}

export const FinanzasActividadService = {
  async obtenerCaja(actividadId: string): Promise<CajaActividad> {
    const r = await rpc<{ data: CajaActividad }>(
      'api_obtener_caja_actividad', { p_actividad_id: actividadId }, 'No se pudo cargar la caja de la actividad');
    return r.data;
  },

  async listarFondos(actividadId: string): Promise<FondoActividad[]> {
    const r = await rpc<{ fondos: FondoActividad[] }>(
      'api_listar_fondos_actividad', { p_actividad_id: actividadId }, 'No se pudieron cargar los ingresos');
    return r.fondos ?? [];
  },

  /** Devuelve el id del movimiento creado. */
  async registrarFondo(actividadId: string, fondo: NuevoFondo): Promise<string> {
    const r = await rpc<{ transaccion_id: string }>(
      'api_registrar_fondo_actividad', { p_actividad_id: actividadId, p_datos: fondo }, 'No se pudo registrar el ingreso');
    return r.transaccion_id;
  },

  /** Define o cambia el destino de una donación; destino vacío = libre. */
  async definirDestino(transaccionId: string, destino: string, rubroId: string | null): Promise<void> {
    await rpc('api_definir_destino_fondo',
      { p_transaccion_id: transaccionId, p_destino: destino, p_rubro_id: rubroId }, 'No se pudo guardar el destino');
  },

  async listarGastosAplicables(fondoId: string): Promise<{ fondo: { id: string; concepto: string; monto: number } & DestinoFondo; gastos: GastoAplicable[] }> {
    return rpc('api_listar_gastos_aplicables', { p_fondo_id: fondoId }, 'No se pudieron cargar los gastos');
  },

  /** Reemplaza todas las aplicaciones de la donación. */
  async guardarAplicaciones(fondoId: string, aplicaciones: { gasto_id: string; monto: number }[]): Promise<void> {
    await rpc('api_guardar_aplicaciones_fondo',
      { p_fondo_id: fondoId, p_aplicaciones: aplicaciones }, 'No se pudieron guardar las aplicaciones');
  },

  async listarAportes(actividadId: string): Promise<AporteEspecie[]> {
    const r = await rpc<{ aportes: AporteEspecie[] }>(
      'api_listar_aportes_especie', { p_actividad_id: actividadId }, 'No se pudieron cargar los aportes en especie');
    return r.aportes ?? [];
  },

  /** Ingrediente del menú recibido como donación (no entra a la caja). */
  async registrarDonacionIngrediente(ingredienteId: string, aportante: string | null, valorUnitario: number | null): Promise<void> {
    await rpc('api_registrar_donacion_ingrediente',
      { p_ingrediente_id: ingredienteId, p_aportante: aportante, p_valor_unitario: valorUnitario },
      'No se pudo registrar la donación');
  },

  /**
   * Constancia (opcional) de un aporte en especie: acta, foto o mensaje del
   * donante o de quien presta. Se guarda con los comprobantes del ítem.
   */
  async adjuntarConstanciaAporte(
    actividadId: string, tipoItem: AporteEspecie['tipo_item'], itemId: string, archivo: File,
  ): Promise<void> {
    await ActividadesExteriorService.subirVoucher(actividadId, {
      tipo_item: tipoItem,
      item_id: itemId,
      nombre_archivo: archivo.name,
      url_archivo: '',
      tipo_comprobante: 'RECIBO',
      notas: 'Constancia de aporte en especie',
    }, archivo);
  },

  /** Valor de referencia por unidad; null = sin valorizar. */
  async valorizarAporte(tipoItem: AporteEspecie['tipo_item'], itemId: string, valorUnitario: number | null): Promise<void> {
    await rpc('api_valorizar_aporte',
      { p_tipo_item: tipoItem, p_item_id: itemId, p_valor_unitario: valorUnitario }, 'No se pudo guardar el valor');
  },

  async devolverFondo(prestamoId: string, devolucion: NuevaDevolucion): Promise<void> {
    await rpc('api_devolver_fondo_actividad', { p_prestamo_id: prestamoId, p_datos: devolucion }, 'No se pudo registrar la devolución');
  },

  async eliminarFondo(transaccionId: string): Promise<void> {
    await rpc('api_eliminar_fondo_actividad', { p_transaccion_id: transaccionId }, 'No se pudo eliminar el ingreso');
  },
};

/** Cierre de la actividad: arqueo, acta y reapertura (migración 206). */
export const LiquidacionActividadService = {
  async obtenerEstado(actividadId: string): Promise<EstadoLiquidacion> {
    return rpc<EstadoLiquidacion>('api_estado_liquidacion', { p_actividad_id: actividadId },
      'No se pudo cargar el estado de la liquidación');
  },

  /** Devuelve la diferencia de arqueo (contado − sistema). */
  async liquidar(
    actividadId: string, datos: { saldo_contado: number; observacion?: string; destino_saldo?: string },
  ): Promise<number> {
    const r = await rpc<{ diferencia: number }>('api_liquidar_actividad',
      { p_actividad_id: actividadId, p_datos: datos }, 'No se pudo liquidar la actividad');
    return Number(r.diferencia);
  },

  async reabrir(actividadId: string, motivo: string): Promise<void> {
    await rpc('api_reabrir_liquidacion', { p_actividad_id: actividadId, p_motivo: motivo },
      'No se pudo reabrir la liquidación');
  },
};

export const OrigenesIngresoService = {
  async listar(soloActivos = false): Promise<OrigenIngreso[]> {
    const r = await rpc<{ origenes: OrigenIngreso[] }>(
      'api_listar_origenes_ingreso', { p_solo_activos: soloActivos }, 'No se pudieron cargar los orígenes de ingreso');
    return r.origenes ?? [];
  },

  async guardar(d: {
    id?: string | null; descripcion: string; icono?: string | null; ayuda?: string | null;
    comportamiento: ComportamientoOrigen; categoria_finanzas?: CategoriaFinanzas | null; activo: boolean;
  }): Promise<ResultadoCatalogo> {
    const { data, error } = await supabase.rpc('api_upsert_origen_ingreso', {
      p_id: d.id ?? null, p_descripcion: d.descripcion, p_icono: d.icono ?? '', p_ayuda: d.ayuda ?? null,
      p_comportamiento: d.comportamiento, p_categoria: d.categoria_finanzas ?? null, p_activo: d.activo,
    });
    if (error) throw new Error('No se pudo guardar el origen');
    return data;
  },

  async eliminar(id: string): Promise<ResultadoCatalogo> {
    const { data, error } = await supabase.rpc('api_eliminar_origen_ingreso', { p_id: id });
    if (error) throw new Error('No se pudo eliminar el origen');
    return data;
  },
};
