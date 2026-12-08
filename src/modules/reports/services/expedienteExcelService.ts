/**
 * EXPEDIENTE EN EXCEL de una actividad de Aire Libre: toda su información,
 * una hoja por tema, pensada para filtrar, sumar y hacer tablas dinámicas.
 *
 *  - Una fila por registro, una columna por dato (sin bloques sueltos).
 *  - Montos y fechas como valores reales (formato S/ y dd/mm/aaaa), no texto.
 *  - Encabezado fijo, autofiltro y fila TOTAL con SUBTOTAL (respeta filtros).
 *  - Lo que el usuario no puede ver (permisos) sale como aviso en su hoja.
 *
 * Datos: expedienteDatosService.ts (misma fuente que el expediente PDF).
 */

import type ExcelJS from 'exceljs';
import { getFechaActual } from '@/utils/dateUtils';
import { ReportGenerationResult, ReportStatus } from '../types/reportTypes';
import {
  CATALOGO_ODS,
  ESTADOS_ACTIVIDAD_EXTERIOR,
  ESTADOS_COMPRA_INGREDIENTE,
  ESTADOS_LOGISTICA,
  ESTADOS_MATERIAL,
  TIPOS_COMIDA_ACTIVIDAD,
  TIPOS_DOCUMENTO_ACTIVIDAD,
} from '@/services/actividadesExteriorService';
import { estadoPago, nombreGrupoPatrulla, totalesPagosExternos } from '@/services/participantesExternosService';
import { ESTRATEGIAS, agruparRanking, puestosConEmpate } from '@/modules/puntajes';
import { cargarDatosExpediente, type Carga, type DatosExpediente } from './expedienteDatosService';
import {
  COLORES_EXCEL,
  aFecha,
  aFechaHora,
  agregarHoja,
  agregarHojaCampos,
  descargarLibro,
  nuevoLibro,
  type CampoExcel,
  type ColumnaExcel,
  type TipoColumna,
  type ValorCelda,
} from './excelLibro';

const hora = (v?: string | null) => (v ? v.slice(0, 5) : '');
const etiqueta = (lista: readonly { value: string; label: string }[], v?: string | null) =>
  lista.find((x) => x.value === v)?.label ?? v ?? '';

/** Color de cada hoja por tema (pestaña y encabezado). */
const C = COLORES_EXCEL;
const COLOR_HOJA: Record<string, string> = {
  Resumen: C.verde, Objetivos: C.gris, Cronograma: C.gris, Staff: C.gris, Documentos: C.gris,
  Programa: C.naranja, Materiales: C.naranja,
  Participantes: C.celeste, Pagos: C.celeste,
  Patrullas: C.purpura, 'Sub campos': C.purpura, Puntajes: C.purpura, Ranking: C.purpura,
  Gastos: C.verdeOscuro, 'Presupuesto por rubro': C.verdeOscuro, 'Ingresos de capital': C.verdeOscuro,
  Devoluciones: C.verdeOscuro, 'Donaciones aplicadas': C.verdeOscuro, 'Aportes en especie': C.verdeOscuro,
  'Compras anuladas': C.verdeOscuro, Liquidaciones: C.verdeOscuro,
  Menú: C.rojo, Logística: C.marron, Inventario: C.indigo,
};

/** agregarHoja con el color del tema de la hoja. */
const hoja = (
  wb: ExcelJS.Workbook, nombre: string, columnas: ColumnaExcel[], filas: ValorCelda[][], opciones: { aviso?: string } = {},
) => agregarHoja(wb, nombre, columnas, filas, { ...opciones, color: COLOR_HOJA[nombre] });

const SIN_ACCESO = 'Sin acceso a esta información o no se pudo cargar.';

/** Hoja con los datos de una carga opcional; sin acceso → hoja con aviso. */
function hojaDe<T>(
  wb: ExcelJS.Workbook, nombre: string, columnas: ColumnaExcel[], carga: Carga<T>, filas: (valor: T) => ValorCelda[][],
) {
  if (!carga.ok) return hoja(wb, nombre, columnas, [], { aviso: SIN_ACCESO });
  return hoja(wb, nombre, columnas, filas(carga.valor));
}

const sumar = <T,>(lista: readonly T[], fn: (x: T) => unknown) => lista.reduce((a, x) => a + (Number(fn(x)) || 0), 0);

// ============= GENERACIÓN =============

/** Arma el libro completo (sin descargar): una hoja por tema. */
export function construirLibroExpediente(d: DatosExpediente): ExcelJS.Workbook {
  const wb = nuevoLibro();

  hojaResumen(wb, d);
  hojaObjetivos(wb, d);
  hojaCronograma(wb, d);
  hojaStaff(wb, d);
  hojaDocumentos(wb, d);
  hojaPrograma(wb, d);
  hojaMateriales(wb, d);
  hojaParticipantes(wb, d);
  hojaPagos(wb, d);
  hojaPatrullas(wb, d);
  hojaSubcampos(wb, d);
  hojaPuntajes(wb, d);
  hojaRanking(wb, d);
  hojaGastos(wb, d);
  hojaPresupuestoRubro(wb, d);
  hojasCapital(wb, d);
  hojaAportes(wb, d);
  hojaComprasAnuladas(wb, d);
  hojaLiquidaciones(wb, d);
  hojaMenu(wb, d);
  hojaLogistica(wb, d);
  hojaInventario(wb, d);
  return wb;
}

export async function generarExpedienteExcel(actividadId: string): Promise<ReportGenerationResult> {
  try {
    const d = await cargarDatosExpediente(actividadId);
    const slug = d.actividad.nombre.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
    const fileName = await descargarLibro(construirLibroExpediente(d), `Expediente_${slug}_${getFechaActual()}`);
    return { status: ReportStatus.SUCCESS, fileName };
  } catch (error) {
    console.error('Error generando Expediente Excel:', error);
    return {
      status: ReportStatus.ERROR,
      fileName: 'expediente_actividad.xlsx',
      error: error instanceof Error ? error.message : 'Error desconocido al generar el Excel',
    };
  }
}

// ============= RESUMEN =============

/** Sección | Campo | Valor (con el formato de cada valor). */
function hojaResumen(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const a = d.actividad;
  const campos: CampoExcel[] = [];
  const add = (seccion: string, campo: string, valor: ValorCelda, tipo: TipoColumna = 'texto') =>
    campos.push({ seccion, campo, valor, tipo, destacado: campo === 'SALDO' });

  const S = 'Datos de la actividad';
  add(S, 'Nombre', a.nombre);
  add(S, 'Código', a.codigo);
  add(S, 'Tipo', a.tipo);
  add(S, 'Estado', etiqueta(ESTADOS_ACTIVIDAD_EXTERIOR, a.estado));
  add(S, 'Fecha de inicio', aFecha(a.fecha_inicio), 'fecha');
  add(S, 'Fecha de fin', aFecha(a.fecha_fin), 'fecha');
  add(S, 'Hora de concentración', hora(a.hora_concentracion));
  add(S, 'Hora de fin', hora(a.hora_fin));
  add(S, 'Lugar', a.ubicacion);
  add(S, 'Dirección / detalle', a.lugar_detalle);
  add(S, 'Punto de encuentro', a.punto_encuentro_lugar || a.punto_encuentro);
  add(S, 'Referencia del punto de encuentro', a.punto_encuentro_referencia);
  add(S, 'Coordenadas GPS', a.coordenadas_gps);
  add(S, 'Costo por participante', a.costo_por_participante, 'moneda');
  add(S, 'Cupo mínimo', a.cupo_minimo, 'numero');
  add(S, 'Ramas participantes', a.ramas_participantes?.join(', '));
  add(S, 'Incluye alimentación', a.incluye_alimentacion, 'siNo');
  add(S, 'Incluye transporte', a.incluye_transporte, 'siNo');
  add(S, 'Límite de inscripción', aFecha(a.fecha_limite_inscripcion), 'fecha');
  add(S, 'Límite de pago', aFecha(a.fecha_limite_pago), 'fecha');
  add(S, 'Presupuesto total', a.presupuesto_total, 'moneda');
  add(S, 'Imagen de ubicación', a.imagen_ubicacion_url);
  add(S, 'Descripción', a.descripcion);
  add(S, 'Participación / asistencia', a.participacion_asistencia);
  add(S, 'Equipamiento obligatorio', a.equipamiento_obligatorio);
  add(S, 'Equipamiento opcional', a.equipamiento_opcional);
  add(S, 'Recomendaciones', a.recomendaciones);
  add(S, 'Notas internas', a.notas_internas);

  const re = a.riesgo_evaluacion;
  add('Evaluación de riesgos', 'Actividad / acción', re?.actividad_accion);
  add('Evaluación de riesgos', 'Lugar', re?.lugar);
  add('Evaluación de riesgos', 'Peligro', re?.peligro);
  add('Evaluación de riesgos', 'Riesgo', re?.riesgo);
  add('Evaluación de riesgos', 'Consecuencia', re?.consecuencia);
  add('Evaluación de riesgos', 'Severidad', re?.severidad);
  add('Evaluación de riesgos', 'Frecuencia', re?.frecuencia);
  add('Evaluación de riesgos', 'Índice', re?.indice, 'numero');
  add('Evaluación de riesgos', 'Acciones preventivas', re?.acciones_preventivas);
  const rp = a.riesgo_protocolo;
  add('Protocolo de emergencia', 'Procedimiento', rp?.nombre_procedimiento);
  add('Protocolo de emergencia', 'Responsable', rp?.responsable_nombre);
  add('Protocolo de emergencia', 'Forma de contacto', rp?.forma_contacto);
  add('Protocolo de emergencia', 'Pasos a realizar', rp?.pasos_a_realizar);
  add('Protocolo de emergencia', 'Acciones preventivas', rp?.acciones_preventivas);
  add('Protocolo de emergencia', 'Observaciones', rp?.observaciones);

  // Indicadores (pestaña Reportes)
  const I = 'Indicadores';
  const externos = d.externos.ok ? d.externos.valor.participantes.length : 0;
  const ext = totalesPagosExternos(d.pagosExternos.ok ? d.pagosExternos.valor : null);
  const caja = d.caja.ok ? d.caja.valor : null;
  const esperado = caja ? caja.cuotas_esperadas
    : sumar(a.participantes, (p) => p.monto_a_pagar ?? a.costo_por_participante ?? 0) + ext.esperado;
  const recaudado = caja ? caja.ingresos.cuotas_scouts + caja.ingresos.cuotas_externas
    : sumar(a.participantes, (p) => p.monto_pagado) + ext.recaudado;
  add(I, 'Participantes (total)', a.participantes.length + externos, 'numero');
  add(I, 'Scouts del grupo', a.participantes.length, 'numero');
  add(I, 'Externos', d.externos.ok ? externos : 'Sin acceso', 'numero');
  add(I, 'Staff', a.staff.length, 'numero');
  add(I, 'Scouts confirmados', a.participantes.filter((p) => p.confirmado).length, 'numero');
  add(I, 'Scouts con pago completo', a.participantes.filter((p) => p.pagado_completo).length, 'numero');
  add(I, 'Cuotas esperadas', esperado, 'moneda');
  add(I, 'Cuotas recaudadas', recaudado, 'moneda');
  add(I, '% de recaudación', esperado > 0 ? recaudado / esperado : null, 'porcentaje');
  add(I, 'Programas', a.programas.length, 'numero');
  add(I, 'Bloques / juegos', sumar(a.programas, (p) => p.bloques.length), 'numero');
  add(I, 'Platos de menú', a.menu.length, 'numero');

  if (caja) {
    const C = 'Caja';
    add(C, 'Ingresos totales', caja.ingresos.total, 'moneda');
    add(C, 'Cuotas de scouts', caja.ingresos.cuotas_scouts, 'moneda');
    add(C, 'Cuotas de externos', caja.ingresos.cuotas_externas, 'moneda');
    add(C, 'Capital', caja.ingresos.capital, 'moneda');
    caja.ingresos.capital_por_origen.forEach((o) => add(C, `Capital - ${o.nombre}`, o.monto, 'moneda'));
    add(C, 'Gastos totales', caja.gastos.total, 'moneda');
    add(C, 'Gastos - compras directas', caja.gastos.compras, 'moneda');
    add(C, 'Gastos - ítems', caja.gastos.items, 'moneda');
    add(C, 'Devoluciones', caja.devoluciones, 'moneda');
    add(C, 'Ajustes de arqueo', caja.ajustes_arqueo, 'moneda');
    add(C, 'SALDO', caja.saldo, 'moneda');
    add(C, 'Por devolver (total)', caja.por_devolver.total, 'moneda');
    add(C, 'Por devolver a tesorería', caja.por_devolver.tesoreria, 'moneda');
    add(C, 'Por devolver a personas', caja.por_devolver.personas, 'moneda');
    add(C, 'Donaciones con destino recibidas', caja.restringido.recibido, 'moneda');
    add(C, 'Donaciones aplicadas', caja.restringido.aplicado, 'moneda');
    add(C, 'Donaciones por aplicar', caja.restringido.por_aplicar, 'moneda');
    add(C, 'Disponible libre', caja.restringido.disponible_libre, 'moneda');
    const R = 'Costo real';
    add(R, 'Desembolso', caja.costo_real.desembolso, 'moneda');
    add(R, 'Aportes en especie', caja.costo_real.especie, 'moneda');
    caja.costo_real.especie_por_modalidad.forEach((m) => add(R, `Especie - ${m.modalidad}`, m.monto, 'moneda'));
    add(R, 'Costo real total', caja.costo_real.total, 'moneda');
    add(R, 'Participantes', caja.costo_real.participantes, 'numero');
    add(R, 'Costo por participante', caja.costo_real.por_participante, 'moneda');
    add(R, 'Aportes sin valorizar', caja.costo_real.aportes_sin_valorizar, 'numero');
  } else {
    add('Caja', 'Caja de la actividad', SIN_ACCESO);
  }

  if (d.dashPresupuesto.ok) {
    const p = d.dashPresupuesto.valor;
    const P = 'Presupuesto';
    add(P, 'Total estimado', p.total_estimado, 'moneda');
    add(P, 'Total real', p.total_real, 'moneda');
    add(P, 'Pendiente', p.total_pendiente, 'moneda');
    add(P, 'Diferencia global', p.diferencia_global, 'moneda');
    add(P, 'Ahorro', p.ahorro, 'moneda');
    add(P, 'Sobrecosto', p.sobrecosto, 'moneda');
    add(P, 'Ítems totales', p.total_items, 'numero');
    add(P, 'Ítems comprados', p.items_comprados, 'numero');
    add(P, 'Ítems pendientes', p.items_pendientes, 'numero');
    add(P, 'Ítems donados', p.items_donados ?? 0, 'numero');
    add(P, 'Total donado (estimado)', p.total_donado ?? 0, 'moneda');
    add(P, 'Comprobantes', p.total_vouchers, 'numero');
    add(P, 'Avance de compras', (Number(p.porcentaje_avance) || 0) / 100, 'porcentaje');
  }

  if (d.dashInventario.ok) {
    const v = d.dashInventario.valor;
    const N = 'Inventario';
    add(N, 'Total de ítems', v.total_items, 'numero');
    add(N, 'Prestados', v.prestados, 'numero');
    add(N, 'Devueltos', v.devueltos, 'numero');
    add(N, 'Pendientes de devolución', v.pendientes_devolucion, 'numero');
    add(N, 'Dañados', v.dañados, 'numero');
  }

  if (d.configSubcampos.ok) {
    const c = d.configSubcampos.valor;
    add('Sub campos y puntajes', 'Modo de sub campos', c.modo === 'JUEGOS' ? 'Por juegos' : 'Por patrullas');
    add('Sub campos y puntajes', 'Forma de puntuar', ESTRATEGIAS[c.modoPuntaje]?.titulo ?? c.modoPuntaje);
    add('Sub campos y puntajes', 'Puntos por puesto', c.puntosPorPuesto?.map((p, i) => `${i + 1}°: ${p}`).join(' · '));
  }

  if (d.liquidacion.ok) {
    const l = d.liquidacion.valor;
    const v = l.vigente;
    const L = 'Liquidación';
    add(L, 'Estado de la actividad', l.estado_actividad);
    add(L, 'Puede liquidarse', l.puede_liquidar, 'siNo');
    add(L, 'Liquidada', !!v, 'siNo');
    add(L, 'Liquidada el', aFechaHora(v?.liquidado_at), 'fechaHora');
    add(L, 'Liquidada por', v?.liquidado_por_nombre);
    add(L, 'Saldo del sistema', v ? v.saldo_sistema : l.revision.saldo_sistema, 'moneda');
    add(L, 'Saldo contado', v?.saldo_contado, 'moneda');
    add(L, 'Diferencia de arqueo', v?.diferencia, 'moneda');
    add(L, 'Destino del saldo', v?.destino_saldo);
    add(L, 'Observación', v?.observacion);
    add(L, 'Revisión: cuotas pendientes', l.revision.cuotas_pendientes, 'moneda');
    add(L, 'Revisión: por devolver', l.revision.por_devolver, 'moneda');
    add(L, 'Revisión: donaciones por aplicar', l.revision.donaciones_por_aplicar, 'moneda');
    add(L, 'Revisión: aportes sin valorizar', l.revision.aportes_sin_valorizar, 'numero');
  }

  agregarHojaCampos(wb, 'Resumen', campos, { color: COLOR_HOJA.Resumen });
}

// ============= DATOS GENERALES =============

function hojaObjetivos(wb: ExcelJS.Workbook, { actividad: a }: DatosExpediente) {
  hoja(wb, 'Objetivos', [{ titulo: 'Tipo', ancho: 16 }, { titulo: 'Objetivo', ancho: 60 }, { titulo: 'Meta', ancho: 50 }], [
    ...(a.objetivo_general ? [['General', a.objetivo_general, ''] as ValorCelda[]] : []),
    ...(a.objetivos_especificos ?? []).map((o) => ['Específico', o.objetivo_especifico, o.meta]),
    ...(a.ods_seleccionados ?? []).map((num) => ['ODS', `${num}. ${CATALOGO_ODS.find((o) => o.numero === num)?.nombre ?? ''}`, '']),
  ]);
}

function hojaCronograma(wb: ExcelJS.Workbook, { actividad: a }: DatosExpediente) {
  const filas = a.cronograma_actividades ?? [];
  const semanas = a.cronograma_semanas || Math.max(0, ...filas.map((f) => f.semanas.length));
  hoja(wb, 'Cronograma', [
    { titulo: 'Actividad', ancho: 40 },
    ...Array.from({ length: semanas }, (_, i) => ({ titulo: `S${i + 1}`, ancho: 5 })),
  ], filas.map((f) => [f.actividad, ...Array.from({ length: semanas }, (_, i) => (f.semanas[i] ? 'X' : ''))]));
}

function hojaStaff(wb: ExcelJS.Workbook, { actividad: a }: DatosExpediente) {
  hoja(wb, 'Staff', [
    { titulo: 'Nombre', ancho: 30 }, { titulo: 'Rol', ancho: 18 }, { titulo: 'Grupo scout' }, { titulo: 'DNI', ancho: 12 },
    { titulo: 'Edad', tipo: 'numero', ancho: 7 }, { titulo: 'Código asociado', ancho: 14 }, { titulo: 'Teléfono', ancho: 14 },
    { titulo: 'Responsabilidades', ancho: 40 }, { titulo: 'Confirmado', tipo: 'siNo' },
  ], a.staff.map((s) => [
    s.nombre, s.rol, s.grupo_scout_nombre, s.dni, s.edad, s.codigo_asociado, s.telefono_contacto, s.responsabilidades, s.confirmado,
  ]));
}

function hojaDocumentos(wb: ExcelJS.Workbook, { actividad: a }: DatosExpediente) {
  hoja(wb, 'Documentos', [
    { titulo: 'Tipo', ancho: 16 }, { titulo: 'Nombre', ancho: 30 }, { titulo: 'Descripción', ancho: 40 }, { titulo: 'Archivo', ancho: 30 },
    { titulo: 'Estado', ancho: 12 }, { titulo: 'Versión', tipo: 'numero', ancho: 8 }, { titulo: 'Enlace', ancho: 50 },
  ], a.documentos.map((doc) => [
    etiqueta(TIPOS_DOCUMENTO_ACTIVIDAD, doc.tipo), doc.nombre, doc.descripcion, doc.nombre_archivo, doc.estado, doc.version, doc.url_archivo,
  ]));
}

// ============= PROGRAMA =============

function hojaPrograma(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const filas: ValorCelda[][] = [];
  d.actividad.programas.forEach((pr) => {
    const base = [pr.nombre, pr.tipo, aFecha(pr.fecha), hora(pr.hora_inicio), hora(pr.hora_fin), d.etiquetas.persona(pr.responsable_id), pr.descripcion];
    if (pr.bloques.length === 0) filas.push([...base, '', '', null, '', '', '', '', '', '', '']);
    pr.bloques.forEach((b) => filas.push([
      ...base, hora(b.hora_inicio), hora(b.hora_fin), b.duracion_minutos, b.nombre, b.tipo_bloque,
      d.etiquetas.persona(b.responsable_id), d.etiquetas.subcampoDeJuego(b.id), b.descripcion, b.materiales_necesarios, b.observaciones,
    ]));
  });
  hoja(wb, 'Programa', [
    { titulo: 'Programa', ancho: 24 }, { titulo: 'Tipo', ancho: 11 }, { titulo: 'Fecha', tipo: 'fecha' },
    { titulo: 'Inicio programa', ancho: 9 }, { titulo: 'Fin programa', ancho: 9 }, { titulo: 'Responsable programa' }, { titulo: 'Descripción programa', ancho: 30 },
    { titulo: 'Inicio bloque', ancho: 9 }, { titulo: 'Fin bloque', ancho: 9 }, { titulo: 'Minutos', tipo: 'numero', ancho: 8 },
    { titulo: 'Bloque / juego', ancho: 28 }, { titulo: 'Tipo de bloque', ancho: 14 }, { titulo: 'Responsable bloque' }, { titulo: 'Sub campo', ancho: 16 },
    { titulo: 'Descripción bloque', ancho: 40 }, { titulo: 'Materiales necesarios', ancho: 30 }, { titulo: 'Observaciones', ancho: 30 },
  ], filas);
}

function hojaMateriales(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const filas: ValorCelda[][] = [];
  let sinAcceso = false;
  d.actividad.programas.forEach((pr) => pr.bloques.forEach((b) => {
    const lista = b.id ? d.materiales.get(b.id) : [];
    if (lista === null) sinAcceso = true;
    (lista ?? []).forEach((m) => filas.push([
      pr.nombre, b.nombre, m.nombre, m.descripcion, d.etiquetas.categoriaMaterial(m.categoria), m.cantidad, m.cantidad_real, m.unidad,
      m.precio_unitario, m.subtotal, etiqueta(ESTADOS_MATERIAL, m.estado), d.etiquetas.modalidad(m.fuente), m.proveedor,
      aFecha(m.fecha_compra), m.es_consumible, m.devuelto, m.notas,
    ]));
  }));
  hoja(wb, 'Materiales', [
    { titulo: 'Programa', ancho: 20 }, { titulo: 'Bloque', ancho: 24 }, { titulo: 'Material', ancho: 24 }, { titulo: 'Descripción', ancho: 24 },
    { titulo: 'Categoría', ancho: 16 }, { titulo: 'Cantidad', tipo: 'numero' }, { titulo: 'Cantidad real', tipo: 'numero' }, { titulo: 'Unidad', ancho: 10 },
    { titulo: 'Precio unit.', tipo: 'moneda' }, { titulo: 'Subtotal', tipo: 'moneda', total: true }, { titulo: 'Estado', ancho: 13 },
    { titulo: 'Modalidad', ancho: 14 }, { titulo: 'Proveedor' }, { titulo: 'Fecha compra', tipo: 'fecha' }, { titulo: 'Consumible', tipo: 'siNo' },
    { titulo: 'Devuelto', tipo: 'siNo' }, { titulo: 'Notas', ancho: 30 },
  ], filas, { aviso: sinAcceso ? 'Algunos materiales no se pudieron cargar.' : undefined });
}

// ============= PARTICIPANTES Y PAGOS =============

function hojaParticipantes(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const a = d.actividad;
  const cuota = (p: (typeof a.participantes)[number]) => p.monto_a_pagar ?? a.costo_por_participante ?? 0;
  const filas: ValorCelda[][] = a.participantes.map((p) => [
    'Scout', p.scout_nombre, p.scout_codigo, p.dni, p.edad, p.codigo_asociado, p.celular, '', p.contacto_emergencia_telefono,
    p.patrulla_nombre, 'Nuestro grupo', p.estado_inscripcion, p.confirmado, p.estado_autorizacion, aFecha(p.fecha_autorizacion),
    p.autorizacion_aceptada_nombre, aFechaHora(p.autorizacion_aceptada_at), cuota(p), p.monto_pagado || 0, cuota(p) - (p.monto_pagado || 0),
    p.pagado_completo, p.metodo_pago, aFecha(p.fecha_pago), p.pago_origen, p.comprobante_nombre, p.notas_pago,
    p.restricciones_alimentarias, p.observaciones, null,
  ]);

  if (d.externos.ok) {
    const patrullaDe = new Map(d.externos.valor.patrullas.map((pa) => [pa.id, pa]));
    d.externos.valor.participantes.forEach((pe) => {
      const pa = pe.patrulla_actividad_id ? patrullaDe.get(pe.patrulla_actividad_id) : undefined;
      filas.push([
        'Externo', `${pe.apellidos}, ${pe.nombres}`, '', pe.dni, pe.edad, pe.codigo_asociado, '', pe.contacto_emergencia, pe.contacto_telefono,
        pa?.nombre ?? 'Sin patrulla', pa?.grupo_nombre, '', null, '', null, '', null, null, null, null, null, '', null, '', '',
        'Paga por patrulla (ver hoja Pagos)', '', '', aFechaHora(pe.created_at),
      ]);
    });
  }

  filas.sort((x, y) => String(x[0]).localeCompare(String(y[0])) || String(x[1]).localeCompare(String(y[1])));

  hoja(wb, 'Participantes', [
    { titulo: 'Tipo', ancho: 9 }, { titulo: 'Apellidos y nombres', ancho: 32 }, { titulo: 'Código', ancho: 11 }, { titulo: 'DNI', ancho: 12 },
    { titulo: 'Edad', tipo: 'numero', ancho: 6 }, { titulo: 'Código asociado', ancho: 14 }, { titulo: 'Celular', ancho: 13 },
    { titulo: 'Contacto de emergencia', ancho: 24 }, { titulo: 'Teléfono de emergencia', ancho: 14 }, { titulo: 'Patrulla', ancho: 16 },
    { titulo: 'Grupo scout', ancho: 20 }, { titulo: 'Inscripción', ancho: 12 }, { titulo: 'Confirmado', tipo: 'siNo' },
    { titulo: 'Autorización', ancho: 12 }, { titulo: 'Fecha autorización', tipo: 'fecha' }, { titulo: 'Aceptada por', ancho: 22 },
    { titulo: 'Aceptada el', tipo: 'fechaHora' }, { titulo: 'Cuota', tipo: 'moneda', total: true }, { titulo: 'Pagado', tipo: 'moneda', total: true },
    { titulo: 'Saldo', tipo: 'moneda', total: true }, { titulo: 'Pago completo', tipo: 'siNo' }, { titulo: 'Método de pago', ancho: 14 },
    { titulo: 'Fecha de pago', tipo: 'fecha' }, { titulo: 'Origen del pago', ancho: 14 }, { titulo: 'Comprobante', ancho: 20 },
    { titulo: 'Notas de pago', ancho: 28 }, { titulo: 'Restricciones alimentarias', ancho: 26 }, { titulo: 'Observaciones', ancho: 28 },
    { titulo: 'Registrado (externos)', tipo: 'fechaHora' },
  ], filas, { aviso: d.externos.ok ? undefined : `Participantes externos: ${SIN_ACCESO}` });
}

/** Todos los cobros: historial de cada scout + pagos de patrullas externas. */
function hojaPagos(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const filas: ValorCelda[][] = [];
  let sinAcceso = !d.pagosExternos.ok;
  d.actividad.participantes.forEach((p) => {
    const lista = d.pagosScouts.get(p.id);
    if (lista === null) sinAcceso = true;
    (lista ?? []).forEach((pg) => filas.push([
      aFecha(pg.fecha), 'Scout', p.scout_nombre, 'Nuestro grupo', pg.monto, pg.metodo_pago, pg.origen, pg.comprobante_url, pg.notas,
    ]));
  });
  if (d.pagosExternos.ok) {
    d.pagosExternos.valor.patrullas.forEach((r) => r.pagos.forEach((pg) => filas.push([
      aFecha(pg.fecha_pago), 'Patrulla externa', r.nombre, r.grupo_nombre, pg.monto, pg.metodo_pago, '', pg.comprobante_url, pg.notas,
    ])));
  }
  filas.sort((x, y) => ((x[0] as Date | null)?.getTime() ?? 0) - ((y[0] as Date | null)?.getTime() ?? 0));
  hoja(wb, 'Pagos', [
    { titulo: 'Fecha', tipo: 'fecha' }, { titulo: 'Tipo', ancho: 15 }, { titulo: 'Pagador', ancho: 30 }, { titulo: 'Grupo scout', ancho: 20 },
    { titulo: 'Monto', tipo: 'moneda', total: true }, { titulo: 'Método', ancho: 14 }, { titulo: 'Origen', ancho: 12 },
    { titulo: 'Comprobante (enlace)', ancho: 40 }, { titulo: 'Notas', ancho: 30 },
  ], filas, { aviso: sinAcceso ? `Parte de los pagos: ${SIN_ACCESO}` : undefined });
}

// ============= PATRULLAS, SUB CAMPOS, PUNTAJES =============

function hojaPatrullas(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const a = d.actividad;
  const integrantes = new Map<string, string[]>();
  const agregar = (id: string | null | undefined, nombre: string) => {
    const k = id ?? 'SIN';
    integrantes.set(k, [...(integrantes.get(k) ?? []), nombre]);
  };
  a.participantes.forEach((p) => agregar(p.patrulla_actividad_id, p.scout_nombre));
  if (d.externos.ok) d.externos.valor.participantes.forEach((pe) => agregar(pe.patrulla_actividad_id, `${pe.apellidos}, ${pe.nombres}`));
  const pagos = new Map((d.pagosExternos.ok ? d.pagosExternos.valor.patrullas : []).map((r) => [r.patrulla_id, r]));

  const filas: ValorCelda[][] = [...a.patrullas_actividad].sort((x, y) => (x.orden ?? 0) - (y.orden ?? 0)).map((p) => {
    const lista = (integrantes.get(p.id) ?? []).sort();
    const pago = pagos.get(p.id);
    return [
      p.nombre, p.grupo_nombre ? 'Externa' : 'Propia', nombreGrupoPatrulla(p.grupo_nombre), p.color, lista.length, p.puntaje_total,
      pago?.total ?? null, pago?.pagado ?? null, pago ? Number(pago.total) - Number(pago.pagado) : null, pago ? estadoPago(pago) : '',
      lista.join('; '),
    ];
  });
  const sin = integrantes.get('SIN') ?? [];
  if (sin.length) filas.push(['Sin patrulla', '', '', '', sin.length, null, null, null, null, '', sin.sort().join('; ')]);

  hoja(wb, 'Patrullas', [
    { titulo: 'Patrulla', ancho: 18 }, { titulo: 'Tipo', ancho: 9 }, { titulo: 'Grupo scout', ancho: 20 }, { titulo: 'Color', ancho: 10 },
    { titulo: 'Integrantes', tipo: 'numero', total: true }, { titulo: 'Puntaje total', tipo: 'numero' },
    { titulo: 'Cuota patrulla (externas)', tipo: 'moneda', total: true }, { titulo: 'Pagado', tipo: 'moneda', total: true },
    { titulo: 'Saldo', tipo: 'moneda', total: true }, { titulo: 'Estado de pago', ancho: 12 }, { titulo: 'Integrantes (nombres)', ancho: 80 },
  ], filas);
}

function hojaSubcampos(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const juegos = new Map<string, string[]>();
  d.actividad.programas.forEach((pr) => pr.bloques.forEach((b) => {
    const sc = d.etiquetas.subcampoDeJuego(b.id);
    if (sc) juegos.set(sc, [...(juegos.get(sc) ?? []), b.nombre]);
  }));
  hojaDe(wb, 'Sub campos', [
    { titulo: 'Sub campo', ancho: 20 }, { titulo: 'Responsable', ancho: 24 }, { titulo: 'Color', ancho: 10 },
    { titulo: 'N° patrullas', tipo: 'numero' }, { titulo: 'Puntaje total', tipo: 'numero' }, { titulo: 'Patrullas', ancho: 50 }, { titulo: 'Juegos', ancho: 50 },
  ], d.subcampos, (lista) => [...lista].sort((x, y) => x.orden - y.orden).map((sc) => [
    sc.nombre, sc.responsable_nombre, sc.color, sc.cantidad_patrullas ?? sc.patrullas.length, sc.puntaje_total,
    sc.patrullas.map((p) => p.nombre).join('; '), (juegos.get(sc.nombre) ?? []).join('; '),
  ]));
}

function hojaPuntajes(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const grupo = new Map(d.actividad.patrullas_actividad.map((p) => [p.id, nombreGrupoPatrulla(p.grupo_nombre)]));
  hoja(wb, 'Puntajes', [
    { titulo: 'Juego / bloque', ancho: 28 }, { titulo: 'Patrulla', ancho: 18 }, { titulo: 'Grupo scout', ancho: 20 },
    { titulo: 'Sub campo', ancho: 16 }, { titulo: 'Puntaje', tipo: 'numero', total: true }, { titulo: 'Observaciones', ancho: 40 },
  ], d.actividad.puntajes.map((p) => [
    p.bloque_nombre, p.patrulla_nombre, grupo.get(p.patrulla_actividad_id) ?? '', d.etiquetas.subcampo(p.subcampo_id), p.puntaje, p.observaciones,
  ]));
}

function hojaRanking(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const grupo = new Map(d.actividad.patrullas_actividad.map((p) => [p.id, nombreGrupoPatrulla(p.grupo_nombre)]));
  const general = agruparRanking(d.actividad.puntajes);
  const puestos = puestosConEmpate(general);
  const filas: ValorCelda[][] = general.map((r, i) => ['General', puestos[i], r.nombre, grupo.get(r.id) ?? '', r.juegos, r.total]);
  if (d.rankingSubcampos.ok) {
    d.rankingSubcampos.valor.forEach((sc) => {
      const p = puestosConEmpate(sc.ranking.map((r) => ({ total: Number(r.puntaje) })));
      sc.ranking.forEach((r, i) => filas.push([`Sub campo: ${sc.subcampo_nombre}`, p[i], r.patrulla_nombre, nombreGrupoPatrulla(r.grupo_nombre), null, r.puntaje]));
    });
  }
  hoja(wb, 'Ranking', [
    { titulo: 'Ámbito', ancho: 26 }, { titulo: 'Puesto', tipo: 'numero', ancho: 8 }, { titulo: 'Patrulla', ancho: 18 },
    { titulo: 'Grupo scout', ancho: 20 }, { titulo: 'Juegos', tipo: 'numero', ancho: 8 }, { titulo: 'Puntaje', tipo: 'numero' },
  ], filas, { aviso: d.rankingSubcampos.ok ? undefined : `Ranking por sub campo: ${SIN_ACCESO}` });
}

// ============= FINANZAS =============

const ORIGEN_ITEM: Record<string, string> = { ingrediente: 'Menú', material: 'Material', logistica: 'Logística' };

/** Ítems del presupuesto (menú, materiales, logística) + compras directas en una sola lista. */
function hojaGastos(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const filas: ValorCelda[][] = [];
  if (d.detallePresupuesto.ok) {
    d.detallePresupuesto.valor.forEach((it) => filas.push([
      ORIGEN_ITEM[it.tipo_item] ?? it.tipo_item, it.rubro_nombre || d.etiquetas.rubro(it.categoria), d.etiquetas.modalidad(it.origen),
      it.concepto, '', it.unidad, it.cantidad_estimada, it.precio_estimado, it.subtotal_estimado,
      it.cantidad_real, it.precio_real, it.comprado ? it.subtotal_real : 0, it.estado, it.proveedor || it.lugar_compra,
      aFecha(it.fecha_compra), it.total_vouchers, '', '',
    ]));
  }
  (d.actividad.compras ?? []).forEach((c) => filas.push([
    'Compra directa', d.etiquetas.rubro(c.categoria), '', c.concepto, c.descripcion, '', null, null, null,
    c.cantidad, c.precio_unitario, c.monto_total, 'COMPRADO', c.proveedor, aFecha(c.fecha_compra),
    c.comprobante_url ? 1 : 0, [c.tipo_comprobante, c.numero_comprobante].filter(Boolean).join(' '), c.notas,
  ]));
  hoja(wb, 'Gastos', [
    { titulo: 'Origen', ancho: 14 }, { titulo: 'Rubro', ancho: 16 }, { titulo: 'Modalidad', ancho: 13 }, { titulo: 'Concepto', ancho: 28 },
    { titulo: 'Descripción', ancho: 24 }, { titulo: 'Unidad', ancho: 9 }, { titulo: 'Cant. estimada', tipo: 'numero' },
    { titulo: 'Precio estimado', tipo: 'moneda' }, { titulo: 'Subtotal estimado', tipo: 'moneda', total: true },
    { titulo: 'Cant. real', tipo: 'numero' }, { titulo: 'Precio real', tipo: 'moneda' }, { titulo: 'Gastado', tipo: 'moneda', total: true },
    { titulo: 'Estado', ancho: 12 }, { titulo: 'Proveedor / lugar', ancho: 20 }, { titulo: 'Fecha compra', tipo: 'fecha' },
    { titulo: 'Comprobantes', tipo: 'numero' }, { titulo: 'Comprobante (tipo y N°)', ancho: 20 }, { titulo: 'Notas', ancho: 28 },
  ], filas, { aviso: d.detallePresupuesto.ok ? undefined : `Ítems del presupuesto: ${SIN_ACCESO}` });
}

function hojaPresupuestoRubro(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Presupuesto por rubro', [
    { titulo: 'Rubro', ancho: 22 }, { titulo: 'Ítems', tipo: 'numero', total: true }, { titulo: 'Comprados', tipo: 'numero', total: true },
    { titulo: 'Pendientes', tipo: 'numero', total: true }, { titulo: 'Donados', tipo: 'numero', total: true },
    { titulo: 'Estimado', tipo: 'moneda', total: true }, { titulo: 'Real', tipo: 'moneda', total: true },
    { titulo: 'Donado', tipo: 'moneda', total: true }, { titulo: 'Diferencia', tipo: 'moneda', total: true },
    { titulo: 'Comprobantes', tipo: 'numero', total: true }, { titulo: 'Avance', tipo: 'porcentaje' },
  ], d.dashPresupuesto, (p) => p.por_categoria.map((c) => [
    c.nombre || d.etiquetas.rubro(c.categoria), c.total_items ?? c.items_count, c.items_comprados, c.items_pendientes, c.items_donados ?? 0,
    c.total_estimado, c.total_real, c.total_donado ?? 0, c.diferencia, c.vouchers ?? 0, (Number(c.porcentaje_avance) || 0) / 100,
  ]));
}

/** Ingresos de capital, devoluciones de préstamos y donaciones aplicadas. */
function hojasCapital(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Ingresos de capital', [
    { titulo: 'Fecha', tipo: 'fecha' }, { titulo: 'Origen', ancho: 18 }, { titulo: 'Comportamiento', ancho: 18 }, { titulo: 'Concepto', ancho: 28 },
    { titulo: 'Contraparte', ancho: 22 }, { titulo: 'Método', ancho: 13 }, { titulo: 'N° operación', ancho: 14 },
    { titulo: 'Monto', tipo: 'moneda', total: true }, { titulo: 'Destino', ancho: 22 }, { titulo: 'Rubro destino', ancho: 16 },
    { titulo: 'Aplicado', tipo: 'moneda', total: true }, { titulo: 'Por aplicar', tipo: 'moneda', total: true },
    { titulo: 'Estado préstamo', ancho: 14 }, { titulo: 'Devuelto', tipo: 'moneda', total: true }, { titulo: 'Pendiente', tipo: 'moneda', total: true },
    { titulo: 'Vencimiento', tipo: 'fecha' }, { titulo: 'Comprobante (enlace)', ancho: 36 }, { titulo: 'Notas', ancho: 28 },
  ], d.fondos, (fondos) => fondos.map((f) => [
    aFecha(f.fecha), f.origen_nombre, f.comportamiento, f.concepto, f.contraparte, f.metodo_pago, f.numero_operacion, f.monto,
    f.destino ? f.destino.destino : 'Libre', f.destino?.rubro_nombre, f.destino?.aplicado ?? null, f.destino?.por_aplicar ?? null,
    f.prestamo?.estado, f.prestamo?.monto_devuelto ?? null, f.prestamo?.saldo_pendiente ?? null, aFecha(f.prestamo?.fecha_vencimiento),
    f.comprobante_url, f.notas,
  ]));

  hojaDe(wb, 'Devoluciones', [
    { titulo: 'Préstamo / adelanto', ancho: 28 }, { titulo: 'Contraparte', ancho: 22 }, { titulo: 'Fecha', tipo: 'fecha' },
    { titulo: 'Monto', tipo: 'moneda', total: true }, { titulo: 'Método', ancho: 13 }, { titulo: 'Comprobante (enlace)', ancho: 36 }, { titulo: 'Notas', ancho: 28 },
  ], d.fondos, (fondos) => fondos.flatMap((f) => (f.prestamo?.devoluciones ?? []).map((dv) => [
    f.concepto, f.contraparte, aFecha(dv.fecha), dv.monto, dv.metodo_pago, dv.comprobante_url, dv.notas,
  ])));

  hojaDe(wb, 'Donaciones aplicadas', [
    { titulo: 'Donación', ancho: 26 }, { titulo: 'Donante', ancho: 22 }, { titulo: 'Destino', ancho: 22 }, { titulo: 'Gasto financiado', ancho: 28 },
    { titulo: 'Tipo de gasto', ancho: 14 }, { titulo: 'Rubro', ancho: 16 }, { titulo: 'Fecha', tipo: 'fecha' }, { titulo: 'Proveedor', ancho: 18 },
    { titulo: 'Monto del gasto', tipo: 'moneda' }, { titulo: 'Aplicado de la donación', tipo: 'moneda', total: true },
  ], d.fondos, (fondos) => fondos.filter((f) => f.destino).flatMap((f) => (d.gastosDonacion.get(f.id) ?? []).map((g) => [
    f.concepto, f.contraparte, f.destino!.destino, g.concepto, g.tipo, g.rubro_nombre, aFecha(g.fecha), g.proveedor, g.monto, g.aplicado_aqui,
  ])));
}

function hojaAportes(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Aportes en especie', [
    { titulo: 'Ítem', ancho: 26 }, { titulo: 'Sección', ancho: 14 }, { titulo: 'Aportante', ancho: 22 }, { titulo: 'Modalidad', ancho: 14 },
    { titulo: 'Cantidad', tipo: 'numero' }, { titulo: 'Unidad', ancho: 10 }, { titulo: 'Valor unitario', tipo: 'moneda' },
    { titulo: 'Valor total', tipo: 'moneda', total: true }, { titulo: 'Constancias', tipo: 'numero' },
  ], d.aportes, (lista) => lista.map((x) => [
    x.concepto, x.seccion, x.aportante, x.modalidad, x.cantidad, x.unidad, x.valor_referencial_unitario, x.valor_total, x.constancias,
  ]));
}

function hojaComprasAnuladas(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Compras anuladas', [
    { titulo: 'Fecha compra', tipo: 'fecha' }, { titulo: 'Concepto', ancho: 28 }, { titulo: 'Proveedor', ancho: 20 },
    { titulo: 'Monto', tipo: 'moneda', total: true }, { titulo: 'Motivo', ancho: 40 }, { titulo: 'Anulado por', ancho: 22 },
    { titulo: 'Anulado el', tipo: 'fechaHora' }, { titulo: 'Comprobante (enlace)', ancho: 36 },
  ], d.comprasAnuladas, (lista) => lista.map((c) => [
    aFecha(c.fecha_compra), c.concepto, c.proveedor, c.monto_total, c.motivo, c.anulado_por_nombre, aFechaHora(c.anulado_at), c.comprobante_url,
  ]));
}

function hojaLiquidaciones(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Liquidaciones', [
    { titulo: 'Estado', ancho: 12 }, { titulo: 'Liquidada el', tipo: 'fechaHora' }, { titulo: 'Liquidada por', ancho: 22 },
    { titulo: 'Saldo sistema', tipo: 'moneda' }, { titulo: 'Saldo contado', tipo: 'moneda' }, { titulo: 'Diferencia', tipo: 'moneda' },
    { titulo: 'Destino del saldo', ancho: 24 }, { titulo: 'Observación', ancho: 30 },
    { titulo: 'Reabierta el', tipo: 'fechaHora' }, { titulo: 'Reabierta por', ancho: 22 }, { titulo: 'Motivo de reapertura', ancho: 30 },
  ], d.liquidacion, (l) => [
    ...(l.vigente ? [[
      'Vigente', aFechaHora(l.vigente.liquidado_at), l.vigente.liquidado_por_nombre, l.vigente.saldo_sistema, l.vigente.saldo_contado,
      l.vigente.diferencia, l.vigente.destino_saldo, l.vigente.observacion, null, '', '',
    ] as ValorCelda[]] : []),
    ...l.historial.map((h) => [
      'Reabierta', aFechaHora(h.liquidado_at), h.liquidado_por_nombre, h.saldo_sistema, h.saldo_contado, h.diferencia, '', '',
      aFechaHora(h.reabierta_at), h.reabierta_por_nombre, h.motivo_reapertura,
    ]),
  ]);
}

// ============= MENÚ, LOGÍSTICA, INVENTARIO =============

function hojaMenu(wb: ExcelJS.Workbook, d: DatosExpediente) {
  const a = d.actividad;
  const patrulla = new Map(a.patrullas_actividad.map((p) => [p.id, p.nombre]));
  const orden = TIPOS_COMIDA_ACTIVIDAD.map((t) => t.value);
  const menu = [...a.menu].sort((x, y) => x.dia - y.dia || orden.indexOf(x.tipo_comida) - orden.indexOf(y.tipo_comida));
  const filas: ValorCelda[][] = [];
  let sinAcceso = false;
  menu.forEach((m) => {
    const base = [
      m.dia, etiqueta(TIPOS_COMIDA_ACTIVIDAD, m.tipo_comida), m.nombre_plato, m.descripcion, m.responsable_cocina,
      m.patrulla_cocina_id ? patrulla.get(m.patrulla_cocina_id) : '', m.consideraciones_dieteticas,
    ];
    const lista = d.ingredientes.get(m.id);
    if (lista === null) sinAcceso = true;
    if (!lista?.length) filas.push([...base, ...Array(17).fill(null)]);
    (lista ?? []).forEach((i) => filas.push([
      ...base, i.nombre, i.descripcion, i.cantidad, i.unidad, i.precio_unitario, i.subtotal, i.cantidad_comprada, i.precio_unitario_real,
      i.subtotal_real, i.diferencia, etiqueta(ESTADOS_COMPRA_INGREDIENTE, i.estado_compra), i.proveedor, i.lugar_compra,
      aFecha(i.fecha_compra), i.es_opcional, i.notas, i.notas_compra,
    ]));
  });
  hoja(wb, 'Menú', [
    { titulo: 'Día', tipo: 'numero', ancho: 6 }, { titulo: 'Comida', ancho: 12 }, { titulo: 'Plato', ancho: 24 }, { titulo: 'Descripción plato', ancho: 26 },
    { titulo: 'Responsable cocina', ancho: 20 }, { titulo: 'Patrulla cocina', ancho: 16 }, { titulo: 'Consideraciones dietéticas', ancho: 24 },
    { titulo: 'Ingrediente', ancho: 22 }, { titulo: 'Descripción ingrediente', ancho: 22 }, { titulo: 'Cantidad', tipo: 'numero' },
    { titulo: 'Unidad', ancho: 9 }, { titulo: 'Precio unit.', tipo: 'moneda' }, { titulo: 'Subtotal', tipo: 'moneda', total: true },
    { titulo: 'Cant. comprada', tipo: 'numero' }, { titulo: 'Precio real', tipo: 'moneda' }, { titulo: 'Subtotal real', tipo: 'moneda', total: true },
    { titulo: 'Diferencia', tipo: 'moneda', total: true }, { titulo: 'Estado', ancho: 12 }, { titulo: 'Proveedor', ancho: 18 },
    { titulo: 'Lugar de compra', ancho: 18 }, { titulo: 'Fecha compra', tipo: 'fecha' }, { titulo: 'Opcional', tipo: 'siNo' },
    { titulo: 'Notas', ancho: 24 }, { titulo: 'Notas de compra', ancho: 24 },
  ], filas, { aviso: sinAcceso ? 'Algunos ingredientes no se pudieron cargar.' : undefined });
}

function hojaLogistica(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Logística', [
    { titulo: 'Ítem', ancho: 24 }, { titulo: 'Descripción', ancho: 24 }, { titulo: 'Categoría', ancho: 16 }, { titulo: 'Modalidad', ancho: 14 },
    { titulo: 'Cantidad', tipo: 'numero' }, { titulo: 'Unidad', ancho: 9 }, { titulo: 'Precio unit.', tipo: 'moneda' },
    { titulo: 'Subtotal', tipo: 'moneda', total: true }, { titulo: 'Días alquiler', tipo: 'numero' }, { titulo: 'Costo alquiler', tipo: 'moneda', total: true },
    { titulo: 'Estado', ancho: 13 }, { titulo: 'Crítico', tipo: 'siNo' }, { titulo: 'Responsable', ancho: 20 },
    { titulo: 'Proveedor', ancho: 20 }, { titulo: 'Contacto proveedor', ancho: 16 }, { titulo: 'Fecha necesaria', tipo: 'fecha' },
    { titulo: 'Fecha devolución', tipo: 'fecha' }, { titulo: 'Cant. real', tipo: 'numero' }, { titulo: 'Precio real', tipo: 'moneda' },
    { titulo: 'Subtotal real', tipo: 'moneda', total: true }, { titulo: 'Lugar de compra', ancho: 18 }, { titulo: 'Notas', ancho: 24 },
    { titulo: 'Notas de compra', ancho: 24 },
  ], d.logistica, (lista) => lista.map((l) => [
    l.nombre, l.descripcion, d.etiquetas.categoriaLogistica(l.categoria), d.etiquetas.modalidad(l.tipo_costo), l.cantidad, l.unidad,
    l.precio_unitario, l.subtotal, l.dias_alquiler, l.costo_total_alquiler, etiqueta(ESTADOS_LOGISTICA, l.estado), l.es_critico,
    d.etiquetas.persona(l.responsable_id), l.proveedor_nombre, l.proveedor_contacto, aFecha(l.fecha_necesaria), aFecha(l.fecha_devolucion),
    l.cantidad_real, l.precio_unitario_real, l.subtotal_real, l.lugar_compra, l.notas, l.notas_compra,
  ]));
}

function hojaInventario(wb: ExcelJS.Workbook, d: DatosExpediente) {
  hojaDe(wb, 'Inventario', [
    { titulo: 'Código', ancho: 12 }, { titulo: 'Nombre', ancho: 24 }, { titulo: 'Descripción', ancho: 24 }, { titulo: 'Grupo', ancho: 14 },
    { titulo: 'Categoría', ancho: 16 }, { titulo: 'Cantidad', tipo: 'numero', total: true }, { titulo: 'Tipo', ancho: 10 },
    { titulo: 'Prestado por', ancho: 20 }, { titulo: 'Contacto prestador', ancho: 16 }, { titulo: 'Asignado a', ancho: 20 },
    { titulo: 'Tipo de asignación', ancho: 14 }, { titulo: 'Fecha asignación', tipo: 'fecha' }, { titulo: 'Tenedor actual', ancho: 20 },
    { titulo: 'Estado', ancho: 12 }, { titulo: 'Condición', ancho: 11 }, { titulo: 'Devuelto', tipo: 'siNo' },
    { titulo: 'Fecha devolución', tipo: 'fecha' }, { titulo: 'Notas devolución', ancho: 24 }, { titulo: 'Observaciones', ancho: 24 },
    { titulo: 'Registrado', tipo: 'fechaHora' },
  ], d.inventario, (lista) => lista.map((i) => [
    i.codigo_item, i.nombre, i.descripcion, i.grupo, i.categoria, i.cantidad, i.tipo_propiedad, i.prestado_por, i.contacto_prestador,
    i.asignado_a, i.tipo_asignacion, aFecha(i.fecha_asignacion), i.tenedor_actual, i.estado, i.condicion, i.devuelto,
    aFecha(i.fecha_devolucion), i.notas_devolucion, i.observaciones, aFechaHora(i.created_at),
  ]));
}
