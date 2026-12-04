/**
 * Finanzas Service
 * Maneja todas las operaciones financieras: ingresos, egresos, préstamos
 */

import { supabase } from '@/lib/supabase';

// ============= TIPOS =============

export type TipoTransaccion = 'INGRESO' | 'EGRESO' | 'PRESTAMO_RECIBIDO' | 'PRESTAMO_DEVUELTO';

export type CategoriaFinanzas = 
  // Ingresos
  | 'CUOTA_INSCRIPCION' | 'CUOTA_MENSUAL' | 'CUOTA_ACTIVIDAD' | 'DONACION' 
  | 'VENTA_PRODUCTOS' | 'RIFAS' | 'OTROS_INGRESOS'
  // Egresos
  | 'MATERIALES' | 'ALIMENTACION' | 'TRANSPORTE' | 'ALQUILER_EQUIPOS' 
  | 'UNIFORMES' | 'PRIMEROS_AUXILIOS' | 'PUBLICIDAD' | 'EMERGENCIA' 
  | 'SERVICIOS' | 'OTROS_EGRESOS';

export type EstadoPrestamo = 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'CANCELADO';

export type MetodoPago = 'EFECTIVO' | 'YAPE' | 'PLIN' | 'TRANSFERENCIA' | 'TARJETA' | 'OTRO';

export interface ResumenFinanciero {
  ingresos: number;
  egresos: number;
  balance: number;
  prestamos_pendientes: number;
  saldo_disponible: number;
}

export interface Transaccion {
  id: string;
  tipo: TipoTransaccion;
  categoria: CategoriaFinanzas;
  monto: number;
  monto_cubierto?: number;
  concepto: string;
  descripcion?: string;
  proveedor_beneficiario?: string;
  fecha_transaccion: string;
  metodo_pago?: MetodoPago;
  numero_operacion?: string;
  notas?: string;
  responsable_nombre?: string;
  evidencias_count?: number;
  /** Actividad de Aire Libre asociada (migración 199). */
  actividad_id?: string | null;
  actividad_nombre?: string | null;
  /**
   * De dónde viene (200). NULL = registrada en Finanzas.
   * Con valor = la escribe Aire Libre: en Finanzas es de solo lectura.
   */
  origen_tipo?: OrigenTransaccion | null;
  rubro_nombre?: string | null;
  rubro_icono?: string | null;
}

export type OrigenTransaccion =
  | 'FONDO_ACTIVIDAD' | 'CUOTA_SCOUT' | 'CUOTA_PATRULLA_EXTERNA' | 'COMPRA_ACTIVIDAD' | 'ITEM_ACTIVIDAD';

/** Etiqueta del origen de un movimiento que escribe Aire Libre. */
export const ORIGENES_TRANSACCION: Record<OrigenTransaccion, string> = {
  FONDO_ACTIVIDAD: 'Capital de actividad',
  CUOTA_SCOUT: 'Cuota de scout',
  CUOTA_PATRULLA_EXTERNA: 'Cuota de patrulla externa',
  COMPRA_ACTIVIDAD: 'Compra de actividad',
  ITEM_ACTIVIDAD: 'Ítem comprado de actividad',
};

/** ¿Se edita desde Aire Libre (solo lectura en Finanzas)? */
export const esDeActividad = (t: Pick<Transaccion, 'origen_tipo'>): boolean => !!t.origen_tipo;

export interface NuevaTransaccion {
  tipo: TipoTransaccion;
  categoria: CategoriaFinanzas;
  monto: number;
  monto_cubierto?: number;
  concepto: string;
  descripcion?: string;
  proveedor_beneficiario?: string;
  fecha_transaccion: string;
  cuenta_id?: string;
  actividad_id?: string;
  responsable_id?: string;
  metodo_pago?: MetodoPago;
  numero_operacion?: string;
  notas?: string;
  // Datos de préstamo (si aplica)
  prestamista_id?: string;
  prestamista_nombre?: string;
  prestamista_tipo?: TipoPrestamistaPersona;
  fecha_vencimiento?: string;
  motivo_prestamo?: string;
}

export interface Prestamo {
  id: string;
  monto_prestado: number;
  monto_devuelto: number;
  saldo_pendiente: number;
  estado: EstadoPrestamo;
  fecha_prestamo: string;
  fecha_vencimiento?: string;
  fecha_devolucion_completa?: string;
  motivo?: string;
  prestamista_tipo: string;
  prestamista_nombre: string;
  transaccion_concepto?: string;
}

export interface EstadisticaCategoria {
  categoria: CategoriaFinanzas;
  total: number;
  cantidad: number;
}

// ============= CONTABILIDAD POR PERSONA (Saldos Virtuales) =============

export type TipoMovimientoPersona = 'INGRESO' | 'EGRESO';

export interface NuevoMovimientoPersona {
  persona_id: string;
  tipo_movimiento: TipoMovimientoPersona;
  concepto: string;
  monto: number;
  cantidad?: number;
  precio_unitario?: number;
  ganancia_unitaria?: number;
  fecha?: string;
  notas?: string;
}

export interface SaldoPersona {
  persona_id: string;
  nombres: string;
  apellidos: string;
  numero_documento?: string;
  total_ingresos: number;
  total_egresos: number;
  saldo: number;
  ganancia_neta: number;
  inversion: number;
  deuda: number;
  movimientos_count: number;
  ultima_fecha?: string;
}

export interface MovimientoPersona {
  id: string;
  tipo_movimiento: TipoMovimientoPersona;
  concepto: string;
  monto: number;
  cantidad?: number;
  precio_unitario?: number;
  ganancia_unitaria?: number;
  fecha: string;
  notas?: string;
  created_at?: string;
}

export interface MovimientoPersonaConTitular {
  id: string;
  tipo_movimiento: TipoMovimientoPersona;
  concepto: string;
  monto: number;
  cantidad?: number;
  precio_unitario?: number;
  ganancia_unitaria?: number;
  fecha: string;
  notas?: string;
  persona_id: string;
  nombres: string;
  apellidos: string;
  numero_documento?: string;
}

export interface IngresoPorConceptoDetalle {
  id: string;
  concepto: string;
  monto: number;
  cantidad?: number;
  precio_unitario?: number;
  ganancia_unitaria?: number;
  fecha: string;
  persona_id: string;
  nombres: string;
  apellidos: string;
}

export interface IngresoPorConceptoResumen {
  concepto: string;
  movimientos_count: number;
  total_cantidad: number;
  total_monto: number;
  total_ganancia_neta: number;
  total_inversion: number;
  total_deuda: number;
}

export interface MovimientosPersonaDetalle {
  persona: {
    persona_id: string;
    nombres: string;
    apellidos: string;
    numero_documento?: string;
  };
  saldo: number;
  data: MovimientoPersona[];
}

// ============= CONSTANTES =============

export const CATEGORIAS_INGRESO: { value: CategoriaFinanzas; label: string; emoji: string }[] = [
  { value: 'CUOTA_INSCRIPCION', label: 'Cuota de Inscripción', emoji: '📝' },
  { value: 'CUOTA_MENSUAL', label: 'Cuota Mensual', emoji: '📅' },
  { value: 'CUOTA_ACTIVIDAD', label: 'Cuota de Actividad', emoji: '🏕️' },
  { value: 'DONACION', label: 'Donación', emoji: '🎁' },
  { value: 'VENTA_PRODUCTOS', label: 'Venta de Productos', emoji: '🛍️' },
  { value: 'RIFAS', label: 'Rifas', emoji: '🎟️' },
  { value: 'OTROS_INGRESOS', label: 'Otros Ingresos', emoji: '💰' },
];

export const CATEGORIAS_EGRESO: { value: CategoriaFinanzas; label: string; emoji: string }[] = [
  { value: 'MATERIALES', label: 'Materiales', emoji: '📦' },
  { value: 'ALIMENTACION', label: 'Alimentación', emoji: '🍽️' },
  { value: 'TRANSPORTE', label: 'Transporte', emoji: '🚌' },
  { value: 'ALQUILER_EQUIPOS', label: 'Alquiler de Equipos', emoji: '⛺' },
  { value: 'UNIFORMES', label: 'Uniformes', emoji: '👕' },
  { value: 'PRIMEROS_AUXILIOS', label: 'Primeros Auxilios', emoji: '🏥' },
  { value: 'PUBLICIDAD', label: 'Publicidad', emoji: '📢' },
  { value: 'EMERGENCIA', label: 'Emergencia', emoji: '🚨' },
  { value: 'SERVICIOS', label: 'Servicios', emoji: '💡' },
  { value: 'OTROS_EGRESOS', label: 'Otros Egresos', emoji: '💸' },
];

/** Quién presta. TESORERIA = adelanto del grupo a una actividad (199). */
export type TipoPrestamista = 'DIRIGENTE' | 'PADRE' | 'SCOUT' | 'EXTERNO' | 'TESORERIA';
export type TipoPrestamistaPersona = Exclude<TipoPrestamista, 'TESORERIA'>;

/** Única lista de tipos de prestamista (antes repetida en dos diálogos). */
export const TIPOS_PRESTAMISTA: { value: TipoPrestamistaPersona; label: string; emoji: string }[] = [
  { value: 'DIRIGENTE', label: 'Dirigente', emoji: '🎖️' },
  { value: 'PADRE', label: 'Padre de Familia', emoji: '👨‍👩‍👧' },
  { value: 'SCOUT', label: 'Scout', emoji: '⚜️' },
  { value: 'EXTERNO', label: 'Persona externa', emoji: '👤' },
];

/** Etiqueta de cualquier tipo de prestamista (incluye la tesorería). */
export const etiquetaPrestamista = (tipo?: string | null): string =>
  tipo === 'TESORERIA'
    ? '🏦 Tesorería del grupo'
    : (TIPOS_PRESTAMISTA.find((t) => t.value === tipo)?.label ?? tipo ?? '');

export const METODOS_PAGO: { value: MetodoPago; label: string; emoji: string }[] = [
  { value: 'EFECTIVO', label: 'Efectivo', emoji: '💵' },
  { value: 'YAPE', label: 'Yape', emoji: '📱' },
  { value: 'PLIN', label: 'Plin', emoji: '📲' },
  { value: 'TRANSFERENCIA', label: 'Transferencia', emoji: '🏦' },
  { value: 'TARJETA', label: 'Tarjeta', emoji: '💳' },
  { value: 'OTRO', label: 'Otro', emoji: '💰' },
];

export interface ConceptoFinanzas {
  id: string;
  descripcion: string;
  requiere_cantidad: boolean;
  precio_unitario?: number;
  ganancia_unitaria?: number;
  fecha: string;
  activo: boolean;
  /** Si está marcado, un INGRESO con este concepto activa/renueva la membresía anual (31 marzo - 31 marzo) de quien pagó. */
  es_membresia_anual: boolean;
}

// ============= SERVICE CLASS =============

export class FinanzasService {
  /**
   * Catálogo de Conceptos (Finanzas)
   */
  static async listarConceptosFinanzas(soloActivos = false): Promise<ConceptoFinanzas[]> {
    const { data, error } = await supabase.rpc('api_listar_conceptos_finanzas', {
      p_solo_activos: soloActivos,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al listar conceptos');

    return data.conceptos || [];
  }

  static async upsertConceptoFinanzas(concepto: {
    id?: string | null;
    descripcion: string;
    requiere_cantidad: boolean;
    precio_unitario?: number;
    ganancia_unitaria?: number;
    fecha: string;
    activo: boolean;
    es_membresia_anual?: boolean;
  }): Promise<{ success: boolean; id?: string; error?: string }> {
    const { data, error } = await supabase.rpc('api_upsert_concepto_finanzas', {
      p_id: concepto.id || null,
      p_descripcion: concepto.descripcion,
      p_requiere_cantidad: concepto.requiere_cantidad,
      p_precio_unitario: concepto.precio_unitario ?? null,
      p_fecha: concepto.fecha,
      p_activo: concepto.activo,
      p_ganancia_unitaria: concepto.ganancia_unitaria ?? null,
      p_es_membresia_anual: concepto.es_membresia_anual ?? false,
    });

    if (error) throw error;
    return data;
  }

  static async eliminarConceptoFinanzas(id: string): Promise<{ success: boolean; message?: string; error?: string }> {
    const { data, error } = await supabase.rpc('api_eliminar_concepto_finanzas', {
      p_id: id,
    });

    if (error) throw error;
    return data;
  }

  /**
   * Obtiene el resumen financiero general
   */
  static async obtenerResumen(
    cuentaId?: string,
    fechaInicio?: string,
    fechaFin?: string
  ): Promise<ResumenFinanciero> {
    const { data, error } = await supabase.rpc('api_obtener_resumen_financiero', {
      p_cuenta_id: cuentaId || null,
      p_fecha_inicio: fechaInicio || null,
      p_fecha_fin: fechaFin || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener resumen');

    return data.data;
  }

  /**
   * Lista transacciones con filtros
   */
  static async listarTransacciones(filtros: {
    tipo?: TipoTransaccion;
    categoria?: CategoriaFinanzas;
    cuentaId?: string;
    fechaInicio?: string;
    fechaFin?: string;
    /** Solo los movimientos de una actividad de Aire Libre. */
    actividadId?: string;
    limite?: number;
    offset?: number;
  } = {}): Promise<{ transacciones: Transaccion[]; total: number }> {
    const { data, error } = await supabase.rpc('api_listar_transacciones', {
      p_tipo: filtros.tipo || null,
      p_categoria: filtros.categoria || null,
      p_cuenta_id: filtros.cuentaId || null,
      p_fecha_inicio: filtros.fechaInicio || null,
      p_fecha_fin: filtros.fechaFin || null,
      p_limite: filtros.limite || 50,
      p_offset: filtros.offset || 0,
      p_actividad_id: filtros.actividadId || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al listar transacciones');

    return {
      transacciones: data.data,
      total: data.total,
    };
  }

  /**
   * Registra una nueva transacción (ingreso o egreso)
   */
  static async registrarTransaccion(transaccion: NuevaTransaccion): Promise<{
    transaccion_id: string;
    prestamo_id?: string;
  }> {
    const { data, error } = await supabase.rpc('api_registrar_transaccion', {
      p_datos: transaccion,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al registrar transacción');

    return {
      transaccion_id: data.transaccion_id,
      prestamo_id: data.prestamo_id,
    };
  }

  /**
   * Lista préstamos pendientes
   */
  static async listarPrestamos(estado?: EstadoPrestamo): Promise<Prestamo[]> {
    const { data, error } = await supabase.rpc('api_listar_prestamos', {
      p_estado: estado || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al listar préstamos');

    return data.data;
  }

  /**
   * Registra una devolución de préstamo
   */
  static async registrarDevolucion(
    prestamoId: string,
    monto: number,
    fechaDevolucion: string,
    metodoPago: MetodoPago = 'EFECTIVO',
    numeroOperacion?: string,
    notas?: string
  ): Promise<{ devolucion_id: string }> {
    const { data, error } = await supabase.rpc('api_registrar_devolucion', {
      p_prestamo_id: prestamoId,
      p_monto: monto,
      p_fecha_devolucion: fechaDevolucion,
      p_metodo_pago: metodoPago,
      p_numero_operacion: numeroOperacion || null,
      p_notas: notas || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al registrar devolución');

    return { devolucion_id: data.devolucion_id };
  }

  /**
   * Obtiene estadísticas por categoría
   */
  static async estadisticasPorCategoria(
    tipo?: TipoTransaccion,
    fechaInicio?: string,
    fechaFin?: string
  ): Promise<EstadisticaCategoria[]> {
    const { data, error } = await supabase.rpc('api_estadisticas_por_categoria', {
      p_tipo: tipo || null,
      p_fecha_inicio: fechaInicio || null,
      p_fecha_fin: fechaFin || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener estadísticas');

    return data.data;
  }

  /**
   * Sube una evidencia/voucher
   */
  static async subirEvidencia(
    file: File,
    transaccionId?: string,
    prestamoId?: string,
    devolucionId?: string,
    tipoEvidencia: string = 'VOUCHER'
  ): Promise<{ url: string; id: string }> {
    // Subir archivo a Storage
    const fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
    const filePath = `evidencias/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('finanzas')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    // Obtener URL pública
    const { data: urlData } = supabase.storage
      .from('finanzas')
      .getPublicUrl(filePath);

    // Registrar en base de datos
    const { data, error } = await supabase
      .from('evidencias_financieras')
      .insert({
        transaccion_id: transaccionId || null,
        prestamo_id: prestamoId || null,
        devolucion_id: devolucionId || null,
        tipo_evidencia: tipoEvidencia,
        nombre_archivo: file.name,
        url_archivo: urlData.publicUrl,
        mime_type: file.type,
        tamanio_bytes: file.size,
      })
      .select('id')
      .single();

    if (error) throw error;

    return { url: urlData.publicUrl, id: data.id };
  }

  /**
   * Obtiene evidencias de una transacción
   */
  static async obtenerEvidencias(transaccionId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('evidencias_financieras')
      .select('*')
      .eq('transaccion_id', transaccionId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  // ============= CRUD COMPLETO =============

  /**
   * Obtiene una transacción por ID
   */
  static async obtenerTransaccion(transaccionId: string) {
    const { data, error } = await supabase
      .rpc('api_obtener_transaccion', { p_transaccion_id: transaccionId });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener transacción');

    return data.data;
  }

  /**
   * Actualiza una transacción existente
   */
  static async actualizarTransaccion(transaccionId: string, datos: Partial<NuevaTransaccion>) {
    const { data, error } = await supabase
      .rpc('api_actualizar_transaccion', {
        p_transaccion_id: transaccionId,
        p_datos: datos
      });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al actualizar transacción');

    return data;
  }

  /**
   * Agrega o actualiza un préstamo asociado a una transacción existente
   */
  static async agregarPrestamoTransaccion(
    transaccionId: string, 
    datosPrestamo: {
      monto_cubierto: number;
      prestamista_nombre: string;
      prestamista_tipo?: string;
      fecha_vencimiento?: string;
      motivo_prestamo?: string;
    }
  ): Promise<{ prestamo_id: string | null }> {
    const { data, error } = await supabase
      .rpc('api_agregar_prestamo_transaccion', {
        p_transaccion_id: transaccionId,
        p_datos: datosPrestamo
      });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al agregar préstamo');

    return { prestamo_id: data.prestamo_id };
  }

  /**
   * Elimina una transacción y sus dependencias
   */
  static async eliminarTransaccion(transaccionId: string) {
    // Primero eliminamos las evidencias del storage
    const evidencias = await this.obtenerEvidencias(transaccionId);
    
    for (const evidencia of evidencias) {
      try {
        // Extraer el path del archivo de la URL
        const urlPath = new URL(evidencia.url_archivo).pathname;
        const storagePath = urlPath.split('/finanzas/')[1];
        if (storagePath) {
          await supabase.storage.from('finanzas').remove([storagePath]);
        }
      } catch (e) {
        console.warn('Error eliminando archivo de storage:', e);
      }
    }

    // Ahora eliminamos la transacción de la BD
    const { data, error } = await supabase
      .rpc('api_eliminar_transaccion', { p_transaccion_id: transaccionId });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al eliminar transacción');

    return data;
  }

  /**
   * Cancela un préstamo
   */
  static async cancelarPrestamo(prestamoId: string, motivo?: string) {
    const { data, error } = await supabase
      .rpc('api_cancelar_prestamo', {
        p_prestamo_id: prestamoId,
        p_motivo: motivo || null
      });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al cancelar préstamo');

    return data;
  }

  /**
   * Elimina una evidencia
   */
  static async eliminarEvidencia(evidenciaId: string) {
    const { data, error } = await supabase
      .rpc('api_eliminar_evidencia', { p_evidencia_id: evidenciaId });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al eliminar evidencia');

    // Eliminar archivo del storage
    if (data.url_archivo) {
      try {
        const urlPath = new URL(data.url_archivo).pathname;
        const storagePath = urlPath.split('/finanzas/')[1];
        if (storagePath) {
          await supabase.storage.from('finanzas').remove([storagePath]);
        }
      } catch (e) {
        console.warn('Error eliminando archivo de storage:', e);
      }
    }

    return data;
  }

  // ============= CONTABILIDAD POR PERSONA (Saldos Virtuales) =============

  /**
   * Registra un movimiento (INGRESO/EGRESO) en la cuenta virtual de una persona.
   * El saldo se calcula dinámicamente; no se almacena.
   */
  static async registrarMovimientoPersona(
    movimiento: NuevoMovimientoPersona
  ): Promise<{ movimiento_id: string; saldo_actual: number }> {
    const { data, error } = await supabase.rpc('api_registrar_movimiento_persona', {
      p_datos: movimiento,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al registrar movimiento');

    return { movimiento_id: data.movimiento_id, saldo_actual: data.saldo_actual };
  }

  /**
   * Edita un movimiento ya registrado (monto, cantidad, precio_unitario,
   * fecha). Se usa para sumar cobros parciales de una misma venta
   * en vez de crear un movimiento nuevo cada vez — persona, tipo y
   * concepto quedan fijos.
   */
  static async actualizarMovimientoPersona(
    movimientoId: string,
    datos: {
      monto: number;
      cantidad?: number;
      precio_unitario?: number;
      ganancia_unitaria?: number;
      fecha?: string;
      notas?: string;
    }
  ): Promise<{ saldo_actual: number }> {
    const { data, error } = await supabase.rpc('api_actualizar_movimiento_persona', {
      p_id: movimientoId,
      p_datos: datos,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al actualizar movimiento');

    return { saldo_actual: data.saldo_actual };
  }

  /**
   * Lista los saldos virtuales por persona (sólo personas con movimientos).
   */
  static async listarSaldosPersonas(
    busqueda?: string,
    rama?: string | null
  ): Promise<{
    saldos: SaldoPersona[];
    saldoGlobal: number;
    gananciaNetaGlobal: number;
    inversionGlobal: number;
    deudaGlobal: number;
  }> {
    const { data, error } = await supabase.rpc('api_listar_saldos_personas', {
      p_busqueda: busqueda || null,
      p_rama: rama || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener saldos');

    return {
      saldos: data.data || [],
      saldoGlobal: data.saldo_global || 0,
      gananciaNetaGlobal: data.ganancia_neta_global || 0,
      inversionGlobal: data.inversion_global || 0,
      deudaGlobal: data.deuda_global || 0,
    };
  }

  /**
   * Lista los movimientos (auditoría) de una persona junto a su saldo.
   */
  static async listarMovimientosPersona(personaId: string): Promise<MovimientosPersonaDetalle> {
    const { data, error } = await supabase.rpc('api_listar_movimientos_persona', {
      p_persona_id: personaId,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener movimientos');

    return { persona: data.persona, saldo: data.saldo, data: data.data || [] };
  }

  /**
   * Lista el detalle de movimientos de TODAS las personas, opcionalmente
   * filtrado por tipo (INGRESO/EGRESO), para el reporte "Movimientos por Tipo".
   */
  static async listarMovimientosPorTipo(
    tipoMovimiento?: TipoMovimientoPersona
  ): Promise<{
    movimientos: MovimientoPersonaConTitular[];
    totalIngresos: number;
    totalEgresos: number;
    totalGananciaNeta: number;
    totalInversion: number;
    totalDeuda: number;
  }> {
    const { data, error } = await supabase.rpc('api_listar_movimientos_todas_personas', {
      p_tipo_movimiento: tipoMovimiento || null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener movimientos');

    return {
      movimientos: data.data || [],
      totalIngresos: data.total_ingresos || 0,
      totalEgresos: data.total_egresos || 0,
      totalGananciaNeta: data.total_ganancia_neta || 0,
      totalInversion: data.total_inversion || 0,
      totalDeuda: data.total_deuda || 0,
    };
  }

  /**
   * Elimina (anula) un movimiento puntual de una persona.
   */
  static async eliminarMovimientoPersona(movimientoId: string): Promise<void> {
    const { data, error } = await supabase.rpc('api_eliminar_movimiento_persona', {
      p_id: movimientoId,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al eliminar movimiento');
  }

  /**
   * Lista los ingresos (INGRESO) de TODAS las personas agrupables por
   * concepto, para el reporte "Ingresos por Concepto": detalle
   * ordenado por concepto + subtotales (cantidad, ingreso bruto,
   * ganancia neta, inversión y deuda) por concepto. Se puede acotar a
   * uno o más conceptos con el parámetro `conceptos`.
   */
  static async listarIngresosPorConcepto(conceptos?: string[]): Promise<{
    detalle: IngresoPorConceptoDetalle[];
    resumen: IngresoPorConceptoResumen[];
    totalIngresos: number;
    totalGananciaNeta: number;
    totalInversion: number;
    totalDeuda: number;
  }> {
    const { data, error } = await supabase.rpc('api_listar_ingresos_por_concepto', {
      p_conceptos: conceptos?.length ? conceptos : null,
    });

    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || 'Error al obtener ingresos por concepto');

    return {
      detalle: data.detalle || [],
      resumen: data.resumen || [],
      totalIngresos: data.total_ingresos || 0,
      totalGananciaNeta: data.total_ganancia_neta || 0,
      totalInversion: data.total_inversion || 0,
      totalDeuda: data.total_deuda || 0,
    };
  }
}

export default FinanzasService;
