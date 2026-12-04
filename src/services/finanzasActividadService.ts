/**
 * Dinero de una actividad de Aire Libre (migraciones 199 y 200):
 * caja, capital (adelantos, préstamos, donaciones, otros) y devoluciones.
 *
 * Todo se guarda en el libro de Finanzas del grupo (una sola fuente de
 * verdad); aquí solo se ve y se registra desde el contexto de la actividad.
 */
import { supabase } from '@/lib/supabase';
import type { MetodoPago, TipoPrestamistaPersona, CategoriaFinanzas, EstadoPrestamo } from './finanzasService';
import type { OrigenFondo } from '@/utils/origenesFondo';

export interface CajaActividad {
  ingresos: {
    total: number;
    cuotas_scouts: number;
    cuotas_externas: number;
    adelantos: number;
    prestamos: number;
    donaciones: number;
    otros: number;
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
  origen: OrigenFondo;
  categoria: CategoriaFinanzas;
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
  origen: OrigenFondo;
  monto: number;
  fecha: string;
  metodo_pago: MetodoPago;
  concepto?: string;
  numero_operacion?: string;
  notas?: string;
  /** Solo OTROS: VENTA_PRODUCTOS, RIFAS u OTROS_INGRESOS. */
  categoria?: CategoriaFinanzas;
  /** Solo DONACION / OTROS: quién aporta (opcional). */
  proveedor_beneficiario?: string;
  /** Solo PRESTAMO. */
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
