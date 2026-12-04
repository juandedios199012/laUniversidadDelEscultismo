/**
 * Dinero de una actividad de Aire Libre (migraciones 199 y 200):
 * caja, capital (adelantos, préstamos, donaciones, otros) y devoluciones.
 *
 * Todo se guarda en el libro de Finanzas del grupo (una sola fuente de
 * verdad); aquí solo se ve y se registra desde el contexto de la actividad.
 */
import { supabase } from '@/lib/supabase';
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
  /** Ingresos − gastos − devoluciones. */
  saldo: number;
  por_devolver: { total: number; tesoreria: number; personas: number };
}

export interface DevolucionFondo {
  id: string;
  monto: number;
  fecha: string;
  metodo_pago: MetodoPago;
  notas?: string | null;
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

  async registrarFondo(actividadId: string, fondo: NuevoFondo): Promise<void> {
    await rpc('api_registrar_fondo_actividad', { p_actividad_id: actividadId, p_datos: fondo }, 'No se pudo registrar el ingreso');
  },

  async devolverFondo(prestamoId: string, devolucion: NuevaDevolucion): Promise<void> {
    await rpc('api_devolver_fondo_actividad', { p_prestamo_id: prestamoId, p_datos: devolucion }, 'No se pudo registrar la devolución');
  },

  async eliminarFondo(transaccionId: string): Promise<void> {
    await rpc('api_eliminar_fondo_actividad', { p_transaccion_id: transaccionId }, 'No se pudo eliminar el ingreso');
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
