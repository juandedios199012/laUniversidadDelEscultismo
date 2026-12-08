/**
 * EXPEDIENTE COMPLETO de una actividad de Aire Libre: todas las pestañas
 * (Resumen, Programa, Participantes, Patrullas, Sub Campos, Finanzas, Menú,
 * Logística, Inventario, Puntajes, Reportes) con todos sus valores, en un PDF.
 *
 * Los datos los carga expedienteDatosService.ts (misma fuente que el Excel).
 * Lo que el usuario no puede ver (permisos) o falla se reporta como aviso
 * dentro de su sección: el expediente sale igual con el resto.
 */

import React from 'react';
import { getFechaActual } from '@/utils/dateUtils';
import { generateAndDownloadPDF, formatDate } from './pdfService';
import { ReportGenerationResult, ReportStatus } from '../types/reportTypes';
import {
  ActividadesExteriorService,
  CATALOGO_ODS,
  ESTADOS_ACTIVIDAD_EXTERIOR,
  ESTADOS_COMPRA_INGREDIENTE,
  ESTADOS_LOGISTICA,
  ESTADOS_MATERIAL,
  TIPOS_COMIDA_ACTIVIDAD,
  TIPOS_DOCUMENTO_ACTIVIDAD,
  type ActividadExteriorCompleta,
  type IngredienteMenu,
  type MaterialBloque,
  type PagoParticipante,
} from '@/services/actividadesExteriorService';
import { FinanzasActividadService, LiquidacionActividadService } from '@/services/finanzasActividadService';
import {
  ParticipantesExternosService,
  estadoPago,
  nombreGrupoPatrulla,
  totalesPagosExternos,
} from '@/services/participantesExternosService';
import { SubcamposService } from '@/services/subcamposService';
import { ESTRATEGIAS, agruparRanking, puestosConEmpate } from '@/modules/puntajes';
import { ExpedienteActividadTemplate } from '../templates/pdf/anexos/ExpedienteActividadTemplate';
import { cargarDatosExpediente, type Carga } from './expedienteDatosService';
import type {
  ReporteFinancieroDonacionDestino,
  ExpedienteActividadData,
  ExpedienteBloque,
  ExpedienteColumna,
  ExpedienteSeccion,
} from '../types/anexoTypes';

// ============= FORMATO =============

/** react-pdf no dibuja emojis: se quitan de nombres e íconos. */
const limpio = (v: unknown): string =>
  v === null || v === undefined
    ? ''
    : String(v).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

const txt = (v: unknown): string => limpio(v) || '—';
const monto = (v: unknown): string => `S/ ${(Number(v) || 0).toFixed(2)}`;
const montoONulo = (v: unknown): string => (v === null || v === undefined ? '—' : monto(v));
const num = (v: unknown): string => (v === null || v === undefined || v === '' ? '—' : String(Number(v)));
const siNo = (v: unknown): string => (v ? 'Sí' : 'No');
const hora = (v?: string | null): string => (v ? v.slice(0, 5) : '—');
const pct = (v: unknown): string => `${(Number(v) || 0).toFixed(0)}%`;

/** dd/mm/aaaa; acepta DATE ("2026-01-17") y timestamps. */
function fecha(v?: string | null): string {
  if (!v) return '—';
  const [y, m, d] = v.split('T')[0].split('-');
  return d && m && y ? `${d}/${m}/${y}` : v;
}

const fechaHora = (v?: string | null): string =>
  v ? new Date(v).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) : '—';

const etiqueta = (lista: readonly { value: string; label: string }[], valor?: string | null): string =>
  lista.find((x) => x.value === valor)?.label ?? txt(valor);

/** Columnas a partir de [label, peso, align]: los pesos se convierten a % del ancho. */
function cols(def: [string, number, ExpedienteColumna['align']?][]): ExpedienteColumna[] {
  const totalPeso = def.reduce((a, [, p]) => a + p, 0);
  return def.map(([label, peso, align]) => ({ label, width: `${((peso / totalPeso) * 100).toFixed(2)}%`, align }));
}

const tabla = (
  titulo: string | undefined,
  columnas: ExpedienteColumna[],
  filas: string[][],
  extra: { total?: string[]; vacio?: string } = {},
): ExpedienteBloque => ({ tipo: 'tabla', titulo, columnas, filas, ...extra });

const campos = (titulo: string | undefined, lista: [string, string][]): ExpedienteBloque => ({ tipo: 'campos', titulo, campos: lista });

const texto = (titulo: string, valor?: string | null): ExpedienteBloque[] =>
  limpio(valor) ? [{ tipo: 'texto', titulo, texto: limpio(valor) }] : [];

const aviso = (t: string): ExpedienteBloque => ({ tipo: 'aviso', texto: t });

const SIN_ACCESO = 'Sin acceso a esta información o no se pudo cargar.';

const sumar = <T,>(lista: readonly T[], fn: (x: T) => unknown) => lista.reduce((a, x) => a + (Number(fn(x)) || 0), 0);

// ============= GENERACIÓN =============

export async function generarExpedienteActividad(actividadId: string): Promise<ReportGenerationResult> {
  try {
    const d = await cargarDatosExpediente(actividadId);
    const {
      actividad, externos, pagosExternos, configSubcampos: configSc, subcampos, rankingSubcampos: rankingSc, rankingPatrullas,
      caja, fondos, aportes, liquidacion, dashPresupuesto, detallePresupuesto, comprasAnuladas: anuladas,
      logistica, inventario, dashInventario, etiquetas,
    } = d;

    const donaciones: ReporteFinancieroDonacionDestino[] = (fondos.ok ? fondos.valor : [])
      .filter((f) => f.destino)
      .map((f) => ({
        concepto: f.concepto,
        donante: f.contraparte || undefined,
        destino: f.destino!.destino + (f.destino!.rubro_nombre ? ` (${f.destino!.rubro_nombre})` : ''),
        monto: Number(f.monto),
        aplicado: Number(f.destino!.aplicado),
        porAplicar: Number(f.destino!.por_aplicar),
        gastos: (d.gastosDonacion.get(f.id) ?? []).map((g) => ({ fecha: fecha(g.fecha), concepto: g.concepto, monto: Number(g.aplicado_aqui) })),
      }));

    const ctx: Contexto = {
      actividad,
      externos: externos.ok ? externos.valor : null,
      pagosExternos: pagosExternos.ok ? pagosExternos.valor : null,
      rubro: etiquetas.rubro,
      categoriaLog: etiquetas.categoriaLogistica,
      categoriaMat: etiquetas.categoriaMaterial,
      modalidad: (c) => limpio(etiquetas.modalidad(c)),
      staffPorPersona: new Map(actividad.staff.map((s) => [s.persona_id, s.nombre])),
      ingredientes: d.ingredientes,
      materiales: d.materiales,
      pagosScouts: d.pagosScouts,
      subcampoDeJuego: configSc.ok ? configSc.valor.subcampoDeJuego : new Map(),
      nombreSubcampo: new Map((configSc.ok ? configSc.valor.subcampos : []).map((s) => [s.id, limpio(s.nombre)])),
    };

    const secciones: ExpedienteSeccion[] = [
      seccionResumen(ctx),
      seccionPrograma(ctx),
      seccionParticipantes(ctx),
      seccionPatrullas(ctx, rankingPatrullas),
      seccionSubcampos(ctx, configSc, subcampos, rankingSc),
      seccionFinanzas(ctx, { caja, fondos, aportes, liquidacion, dashPresupuesto, detallePresupuesto, anuladas, donaciones }),
      seccionMenu(ctx),
      seccionLogistica(ctx, logistica),
      seccionInventario(inventario, dashInventario),
      seccionPuntajes(ctx, configSc, rankingSc),
      seccionIndicadores(ctx, caja, dashPresupuesto, dashInventario),
    ];

    const inicio = fecha(actividad.fecha_inicio);
    const fin = fecha(actividad.fecha_fin);
    const data: ExpedienteActividadData = {
      nombreActividad: limpio(actividad.nombre),
      codigo: actividad.codigo,
      estado: etiqueta(ESTADOS_ACTIVIDAD_EXTERIOR, actividad.estado),
      fechas: inicio === fin ? inicio : `${inicio} - ${fin}`,
      lugar: limpio(actividad.ubicacion),
      fechaDocumento: formatDate(new Date()),
      secciones,
    };

    const slug = actividad.nombre.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
    const Component = React.createElement(ExpedienteActividadTemplate, { data });
    return await generateAndDownloadPDF(Component, `Expediente_${slug}_${getFechaActual()}`);
  } catch (error) {
    console.error('Error generando Expediente de actividad:', error);
    return {
      status: ReportStatus.ERROR,
      fileName: 'expediente_actividad.pdf',
      error: error instanceof Error ? error.message : 'Error desconocido al generar el expediente',
    };
  }
}

// ============= SECCIONES =============

interface Contexto {
  actividad: ActividadExteriorCompleta;
  externos: Awaited<ReturnType<typeof ParticipantesExternosService.listar>> | null;
  pagosExternos: Awaited<ReturnType<typeof ParticipantesExternosService.listarPagos>> | null;
  rubro: (codigo?: string | null) => string;
  categoriaLog: (codigo?: string | null) => string;
  categoriaMat: (codigo?: string | null) => string;
  modalidad: (codigo?: string | null) => string;
  staffPorPersona: Map<string, string>;
  ingredientes: Map<string, IngredienteMenu[] | null>;
  materiales: Map<string, MaterialBloque[] | null>;
  pagosScouts: Map<string, PagoParticipante[] | null>;
  subcampoDeJuego: Map<string, string>;
  nombreSubcampo: Map<string, string>;
}

function seccionResumen({ actividad: a }: Contexto): ExpedienteSeccion {
  const punto = a.punto_encuentro_lugar
    ? `${a.punto_encuentro_lugar}${a.punto_encuentro_referencia ? ` (${a.punto_encuentro_referencia})` : ''}`
    : a.punto_encuentro;
  const semanas = a.cronograma_semanas || Math.max(0, ...(a.cronograma_actividades ?? []).map((f) => f.semanas.length));
  const re = a.riesgo_evaluacion;
  const rp = a.riesgo_protocolo;

  return {
    titulo: 'RESUMEN Y DATOS GENERALES',
    bloques: [
      campos('Datos de la actividad', [
        ['Nombre', txt(a.nombre)],
        ['Código', txt(a.codigo)],
        ['Tipo', txt(a.tipo)],
        ['Estado', etiqueta(ESTADOS_ACTIVIDAD_EXTERIOR, a.estado)],
        ['Fecha de inicio', fecha(a.fecha_inicio)],
        ['Fecha de fin', fecha(a.fecha_fin)],
        ['Hora de concentración', hora(a.hora_concentracion)],
        ['Hora de fin', hora(a.hora_fin)],
        ['Lugar', txt(a.ubicacion)],
        ['Dirección / detalle', txt(a.lugar_detalle)],
        ['Punto de encuentro', txt(punto)],
        ['Coordenadas GPS', txt(a.coordenadas_gps)],
        ['Costo por participante', monto(a.costo_por_participante)],
        ['Cupo mínimo', num(a.cupo_minimo)],
        ['Ramas participantes', txt(a.ramas_participantes?.join(', '))],
        ['Incluye alimentación', siNo(a.incluye_alimentacion)],
        ['Incluye transporte', siNo(a.incluye_transporte)],
        ['Límite de inscripción', fecha(a.fecha_limite_inscripcion)],
        ['Límite de pago', fecha(a.fecha_limite_pago)],
        ['Presupuesto total', monto(a.presupuesto_total)],
        ['Imagen de ubicación', txt(a.imagen_ubicacion_url)],
      ]),
      ...texto('Descripción', a.descripcion),
      ...texto('Participación / asistencia', a.participacion_asistencia),
      ...texto('Equipamiento obligatorio', a.equipamiento_obligatorio),
      ...texto('Equipamiento opcional', a.equipamiento_opcional),
      ...texto('Recomendaciones', a.recomendaciones),
      ...texto('Notas internas', a.notas_internas),
      ...texto('Objetivo general', a.objetivo_general),
      tabla('Objetivos específicos', cols([['#', 1, 'center'], ['Objetivo específico', 10], ['Meta', 10]]),
        (a.objetivos_especificos ?? []).map((o, i) => [String(i + 1), txt(o.objetivo_especifico), txt(o.meta)])),
      tabla('Objetivos de Desarrollo Sostenible (ODS)', cols([['N°', 1, 'center'], ['ODS', 10]]),
        (a.ods_seleccionados ?? []).map((n) => [String(n), txt(CATALOGO_ODS.find((o) => o.numero === n)?.nombre)])),
      ...(semanas > 0 ? [tabla('Cronograma (Gantt)',
        cols([['Actividad', Math.max(6, semanas)], ...Array.from({ length: semanas }, (_, i) => [`S${i + 1}`, 1, 'center'] as [string, number, 'center'])]),
        (a.cronograma_actividades ?? []).map((f) => [txt(f.actividad), ...Array.from({ length: semanas }, (_, i) => (f.semanas[i] ? 'X' : ''))]))] : []),
      campos('Evaluación de riesgos', [
        ['Actividad / acción', txt(re?.actividad_accion)],
        ['Lugar', txt(re?.lugar)],
        ['Peligro', txt(re?.peligro)],
        ['Riesgo', txt(re?.riesgo)],
        ['Consecuencia', txt(re?.consecuencia)],
        ['Severidad', txt(re?.severidad)],
        ['Frecuencia', txt(re?.frecuencia)],
        ['Índice', num(re?.indice)],
        ['Acciones preventivas', txt(re?.acciones_preventivas)],
      ]),
      campos('Protocolo de emergencia', [
        ['Procedimiento', txt(rp?.nombre_procedimiento)],
        ['Responsable', txt(rp?.responsable_nombre)],
        ['Forma de contacto', txt(rp?.forma_contacto)],
        ['Pasos a realizar', txt(rp?.pasos_a_realizar)],
        ['Acciones preventivas', txt(rp?.acciones_preventivas)],
        ['Observaciones', txt(rp?.observaciones)],
      ]),
      tabla('Staff / responsables', cols([
        ['Nombre', 6], ['Rol', 4], ['Grupo scout', 4], ['DNI', 3], ['Edad', 2, 'center'], ['Cód. asociado', 3],
        ['Teléfono', 3], ['Responsabilidades', 6], ['Confirmado', 2, 'center'],
      ]), a.staff.map((s) => [
        txt(s.nombre), txt(s.rol), txt(s.grupo_scout_nombre), txt(s.dni), num(s.edad), txt(s.codigo_asociado),
        txt(s.telefono_contacto), txt(s.responsabilidades), siNo(s.confirmado),
      ]), { vacio: 'Sin staff registrado' }),
      tabla('Documentos', cols([['Tipo', 3], ['Nombre', 6], ['Descripción', 6], ['Archivo', 5], ['Estado', 2], ['Versión', 1, 'center']]),
        a.documentos.map((d) => [
          etiqueta(TIPOS_DOCUMENTO_ACTIVIDAD, d.tipo), txt(d.nombre), txt(d.descripcion), txt(d.nombre_archivo), txt(d.estado), num(d.version),
        ]), { vacio: 'Sin documentos' }),
    ],
  };
}

function seccionPrograma(ctx: Contexto): ExpedienteSeccion {
  const { actividad, staffPorPersona, subcampoDeJuego, nombreSubcampo, materiales } = ctx;
  const bloques: ExpedienteBloque[] = [];
  if (actividad.programas.length === 0) bloques.push(aviso('La actividad no tiene programas registrados.'));

  actividad.programas.forEach((pr) => {
    bloques.push(campos(`Programa: ${limpio(pr.nombre)}`, [
      ['Tipo', txt(pr.tipo)],
      ['Fecha', fecha(pr.fecha)],
      ['Horario', `${hora(pr.hora_inicio)} - ${hora(pr.hora_fin)}`],
      ['Responsable', txt(pr.responsable_id ? staffPorPersona.get(pr.responsable_id) : '')],
      ['Bloques', String(pr.bloques.length)],
      ['Descripción', txt(pr.descripcion)],
    ]));
    bloques.push(tabla(undefined, cols([
      ['Inicio', 2, 'center'], ['Fin', 2, 'center'], ['Min.', 1.5, 'center'], ['Bloque / juego', 6], ['Tipo', 3],
      ['Responsable', 4], ['Sub campo', 3], ['Descripción', 6], ['Materiales necesarios', 5], ['Observaciones', 5],
    ]), pr.bloques.map((b) => [
      hora(b.hora_inicio), hora(b.hora_fin), num(b.duracion_minutos), txt(b.nombre), txt(b.tipo_bloque),
      txt(b.responsable_id ? staffPorPersona.get(b.responsable_id) : ''),
      txt(b.id ? nombreSubcampo.get(subcampoDeJuego.get(b.id) ?? '') : ''),
      txt(b.descripcion), txt(b.materiales_necesarios), txt(b.observaciones),
    ]), { vacio: 'Sin bloques' }));

    const filasMat: string[][] = [];
    let totalMat = 0;
    let sinAcceso = false;
    pr.bloques.forEach((b) => {
      const lista = b.id ? materiales.get(b.id) : [];
      if (lista === null) sinAcceso = true;
      (lista ?? []).forEach((m) => {
        totalMat += Number(m.subtotal) || 0;
        filasMat.push([
          txt(b.nombre), txt(m.nombre), txt(ctx.categoriaMat(m.categoria)), num(m.cantidad), num(m.cantidad_real), txt(m.unidad),
          monto(m.precio_unitario), monto(m.subtotal), etiqueta(ESTADOS_MATERIAL, m.estado), txt(ctx.modalidad(m.fuente)),
          txt(m.proveedor), fecha(m.fecha_compra), siNo(m.es_consumible), siNo(m.devuelto), txt(m.notas),
        ]);
      });
    });
    if (filasMat.length > 0 || sinAcceso) {
      bloques.push(tabla(`Materiales de "${limpio(pr.nombre)}"`, cols([
        ['Bloque', 4], ['Material', 5], ['Categoría', 3], ['Cant.', 1.5, 'right'], ['Cant. real', 1.5, 'right'], ['Unidad', 2],
        ['P. unit.', 2.5, 'right'], ['Subtotal', 2.5, 'right'], ['Estado', 2.5], ['Modalidad', 3], ['Proveedor', 3],
        ['F. compra', 2.5], ['Consum.', 1.5, 'center'], ['Devuelto', 1.5, 'center'], ['Notas', 4],
      ]), filasMat, { total: ['TOTAL', '', '', '', '', '', '', monto(totalMat), '', '', '', '', '', '', ''] }));
      if (sinAcceso) bloques.push(aviso('Algunos materiales no se pudieron cargar.'));
    }
  });

  return { titulo: 'PROGRAMA', bloques };
}

function seccionParticipantes(ctx: Contexto): ExpedienteSeccion {
  const { actividad: a, externos, pagosExternos, pagosScouts } = ctx;
  const ps = [...a.participantes].sort((x, y) => x.scout_nombre.localeCompare(y.scout_nombre));
  const cuota = (p: (typeof ps)[number]) => p.monto_a_pagar ?? a.costo_por_participante ?? 0;

  const bloques: ExpedienteBloque[] = [
    tabla('Scouts del grupo - datos personales', cols([
      ['#', 1, 'center'], ['Nombre', 6], ['Código', 2.5], ['DNI', 2.5], ['Edad', 1.5, 'center'], ['Cód. asociado', 2.5],
      ['Celular', 2.5], ['Tel. emergencia', 2.5], ['Patrulla', 3], ['Inscripción', 2.5], ['Confirm.', 1.5, 'center'],
      ['Restricciones alimentarias', 4], ['Observaciones', 4],
    ]), ps.map((p, i) => [
      String(i + 1), txt(p.scout_nombre), txt(p.scout_codigo), txt(p.dni), num(p.edad), txt(p.codigo_asociado),
      txt(p.celular), txt(p.contacto_emergencia_telefono), txt(p.patrulla_nombre), txt(p.estado_inscripcion), siNo(p.confirmado),
      txt(p.restricciones_alimentarias), txt(p.observaciones),
    ]), { vacio: 'Sin scouts inscritos' }),
    tabla('Scouts del grupo - autorización y pagos', cols([
      ['#', 1, 'center'], ['Nombre', 6], ['Autorización', 2.5], ['F. autorización', 2.5], ['Aceptada por', 4],
      ['Cuota', 2.5, 'right'], ['Pagado', 2.5, 'right'], ['Saldo', 2.5, 'right'], ['Completo', 1.5, 'center'],
      ['Método', 2.5], ['F. pago', 2.5], ['Origen', 2.5], ['Comprobante', 3], ['Notas de pago', 4],
    ]), ps.map((p, i) => [
      String(i + 1), txt(p.scout_nombre), txt(p.estado_autorizacion), fecha(p.fecha_autorizacion),
      p.autorizacion_aceptada_nombre ? `${limpio(p.autorizacion_aceptada_nombre)} (${fechaHora(p.autorizacion_aceptada_at)})` : '—',
      monto(cuota(p)), monto(p.monto_pagado), monto(cuota(p) - (p.monto_pagado || 0)), siNo(p.pagado_completo),
      txt(p.metodo_pago), fecha(p.fecha_pago), txt(p.pago_origen), txt(p.comprobante_nombre), txt(p.notas_pago),
    ]), {
      total: ['', 'TOTAL', '', '', '', monto(sumar(ps, cuota)), monto(sumar(ps, (p) => p.monto_pagado)),
        monto(sumar(ps, (p) => cuota(p) - (p.monto_pagado || 0))), '', '', '', '', '', ''],
      vacio: 'Sin scouts inscritos',
    }),
  ];

  const filasPagos: string[][] = [];
  let pagosSinAcceso = false;
  ps.forEach((p) => {
    const lista = pagosScouts.get(p.id);
    if (lista === null) pagosSinAcceso = true;
    (lista ?? []).forEach((pg) => filasPagos.push([
      txt(p.scout_nombre), fecha(pg.fecha), monto(pg.monto), txt(pg.metodo_pago), txt(pg.origen), siNo(pg.comprobante_url), txt(pg.notas),
    ]));
  });
  bloques.push(tabla('Historial de pagos de scouts', cols([
    ['Participante', 6], ['Fecha', 2.5], ['Monto', 2.5, 'right'], ['Método', 3], ['Origen', 2.5], ['Comprobante', 2, 'center'], ['Notas', 7],
  ]), filasPagos, { total: ['TOTAL', '', monto(sumar(ps, (p) => sumar(pagosScouts.get(p.id) ?? [], (x) => x.monto))), '', '', '', ''], vacio: 'Sin pagos registrados' }));
  if (pagosSinAcceso) bloques.push(aviso('Parte del historial de pagos no se pudo cargar (permisos).'));

  // Externos
  if (!externos) {
    bloques.push(aviso(`Participantes externos: ${SIN_ACCESO}`));
  } else {
    const patrullaDe = new Map(externos.patrullas.map((p) => [p.id, p]));
    bloques.push(tabla('Patrullas externas', cols([
      ['Patrulla', 5], ['Grupo scout', 5], ['Numeral', 2], ['Región', 3], ['Localidad', 3], ['Integrantes', 2, 'center'],
    ]), externos.patrullas.map((pa) => [
      txt(pa.nombre), txt(pa.grupo_nombre), txt(pa.grupo_numeral), txt(pa.grupo_region), txt(pa.grupo_localidad),
      String(externos.participantes.filter((pe) => pe.patrulla_actividad_id === pa.id).length),
    ]), { vacio: 'Sin patrullas externas' }));
    bloques.push(tabla('Participantes externos', cols([
      ['#', 1, 'center'], ['Apellidos', 4], ['Nombres', 4], ['DNI', 2.5], ['Edad', 1.5, 'center'], ['Cód. asociado', 2.5],
      ['Contacto de emergencia', 4], ['Teléfono', 2.5], ['Patrulla', 3], ['Grupo scout', 4], ['Registrado', 2.5],
    ]), [...externos.participantes]
      .sort((x, y) => `${x.apellidos} ${x.nombres}`.localeCompare(`${y.apellidos} ${y.nombres}`))
      .map((pe, i) => {
        const pa = pe.patrulla_actividad_id ? patrullaDe.get(pe.patrulla_actividad_id) : undefined;
        return [
          String(i + 1), txt(pe.apellidos), txt(pe.nombres), txt(pe.dni), num(pe.edad), txt(pe.codigo_asociado),
          txt(pe.contacto_emergencia), txt(pe.contacto_telefono), txt(pa?.nombre ?? 'Sin patrulla'), txt(pa?.grupo_nombre), fecha(pe.created_at),
        ];
      }), { vacio: 'Sin participantes externos' }));
  }

  if (!pagosExternos) {
    bloques.push(aviso(`Pagos de patrullas externas: ${SIN_ACCESO}`));
  } else if (pagosExternos.patrullas.length > 0) {
    const t = totalesPagosExternos(pagosExternos);
    bloques.push(tabla('Pagos de patrullas externas', cols([
      ['Patrulla', 5], ['Grupo scout', 5], ['Integrantes', 2, 'center'], ['Total', 2.5, 'right'], ['Pagado', 2.5, 'right'], ['Saldo', 2.5, 'right'], ['Estado', 2.5],
    ]), pagosExternos.patrullas.map((r) => [
      txt(r.nombre), txt(r.grupo_nombre), String(r.integrantes), monto(r.total), monto(r.pagado), monto(Number(r.total) - Number(r.pagado)), estadoPago(r),
    ]), { total: ['TOTAL', '', '', monto(t.esperado), monto(t.recaudado), monto(t.esperado - t.recaudado), ''] }));
    bloques.push(tabla('Detalle de pagos de patrullas externas', cols([
      ['Patrulla', 5], ['Fecha', 2.5], ['Monto', 2.5, 'right'], ['Método', 3], ['Comprobante', 4], ['Notas', 6],
    ]), pagosExternos.patrullas.flatMap((r) => r.pagos.map((pg) => [
      `${limpio(r.nombre)} (${limpio(r.grupo_nombre)})`, fecha(pg.fecha_pago), monto(pg.monto), txt(pg.metodo_pago), txt(pg.comprobante_nombre), txt(pg.notas),
    ])), { vacio: 'Sin pagos registrados' }));
  }

  return { titulo: 'PARTICIPANTES', bloques };
}

function seccionPatrullas(
  ctx: Contexto,
  ranking: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.rankingPatrullasActividad>>>,
): ExpedienteSeccion {
  const { actividad: a, externos } = ctx;
  const integrantes = new Map<string, string[]>();
  const agregar = (id: string | null | undefined, nombre: string) => {
    const clave = id ?? 'SIN';
    integrantes.set(clave, [...(integrantes.get(clave) ?? []), limpio(nombre)]);
  };
  a.participantes.forEach((p) => agregar(p.patrulla_actividad_id, p.scout_nombre));
  externos?.participantes.forEach((pe) => agregar(pe.patrulla_actividad_id, `${pe.nombres} ${pe.apellidos}`));

  const patrullas = [...a.patrullas_actividad].sort((x, y) => (x.orden ?? 0) - (y.orden ?? 0));
  const filas = patrullas.map((p) => {
    const lista = integrantes.get(p.id) ?? [];
    return [txt(p.nombre), nombreGrupoPatrulla(p.grupo_nombre), txt(p.color), String(lista.length), num(p.puntaje_total), lista.sort().join(', ') || '—'];
  });
  const sinPatrulla = integrantes.get('SIN') ?? [];
  if (sinPatrulla.length) filas.push(['Sin patrulla', '—', '—', String(sinPatrulla.length), '—', sinPatrulla.sort().join(', ')]);

  return {
    titulo: 'PATRULLAS',
    bloques: [
      tabla('Patrullas de la actividad e integrantes', cols([
        ['Patrulla', 4], ['Grupo', 4], ['Color', 2], ['Integrantes', 2, 'center'], ['Puntaje', 2, 'right'], ['Integrantes (nombres)', 16],
      ]), filas, { vacio: 'Sin patrullas' }),
      ranking.ok
        ? tabla('Ranking de patrullas', cols([['Puesto', 1, 'center'], ['Patrulla', 5], ['Grupo', 5], ['Participantes', 2, 'center'], ['Puntaje total', 2, 'right']]),
          ranking.valor.map((p, i) => [String(i + 1), txt(p.nombre), nombreGrupoPatrulla(p.grupo_nombre), num(p.cantidad_participantes), num(p.puntaje_total)]))
        : aviso(`Ranking de patrullas: ${SIN_ACCESO}`),
    ],
  };
}

type ConfigSc = Awaited<ReturnType<typeof SubcamposService.obtenerConfig>>;
type RankingSc = Awaited<ReturnType<typeof SubcamposService.ranking>>;

function bloquesRankingSubcampos(rankingSc: Carga<RankingSc>): ExpedienteBloque[] {
  if (!rankingSc.ok) return [aviso(`Ranking por sub campo: ${SIN_ACCESO}`)];
  return rankingSc.valor.map((sc) => tabla(
    `Ranking - ${limpio(sc.subcampo_nombre)} (${sc.cantidad_juegos} juegos, ${sc.cantidad_patrullas} patrullas, total ${sc.puntaje_total})`,
    cols([['Puesto', 1, 'center'], ['Patrulla', 6], ['Grupo', 6], ['Puntaje', 2, 'right']]),
    (() => {
      const puestos = puestosConEmpate(sc.ranking.map((r) => ({ total: Number(r.puntaje) })));
      return sc.ranking.map((r, i) => [String(puestos[i]), txt(r.patrulla_nombre), nombreGrupoPatrulla(r.grupo_nombre), num(r.puntaje)]);
    })(),
    { vacio: 'Sin puntajes' },
  ));
}

function seccionSubcampos(
  ctx: Contexto,
  config: Carga<ConfigSc>,
  subcampos: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.listarSubcampos>>>,
  rankingSc: Carga<RankingSc>,
): ExpedienteSeccion {
  const bloques: ExpedienteBloque[] = [];
  if (config.ok) {
    bloques.push(campos('Configuración', [
      ['Modo de sub campos', config.valor.modo === 'JUEGOS' ? 'Por juegos (todas las patrullas rotan)' : 'Por patrullas'],
      ['Forma de puntuar', ESTRATEGIAS[config.valor.modoPuntaje]?.titulo ?? config.valor.modoPuntaje],
      ['Puntos por puesto', config.valor.puntosPorPuesto?.map((p, i) => `${i + 1}°: ${p}`).join(' · ') || '—'],
    ]));
  } else {
    bloques.push(aviso(`Configuración: ${SIN_ACCESO}`));
  }

  if (!subcampos.ok) {
    bloques.push(aviso(`Sub campos: ${SIN_ACCESO}`));
  } else {
    const juegos = new Map<string, string[]>();
    ctx.actividad.programas.forEach((pr) => pr.bloques.forEach((b) => {
      const sc = b.id ? ctx.subcampoDeJuego.get(b.id) : undefined;
      if (sc) juegos.set(sc, [...(juegos.get(sc) ?? []), limpio(b.nombre)]);
    }));
    bloques.push(tabla('Sub campos', cols([
      ['Sub campo', 4], ['Responsable', 4], ['Color', 2], ['N° patrullas', 2, 'center'], ['Puntaje', 2, 'right'], ['Patrullas', 8], ['Juegos', 8],
    ]), [...subcampos.valor].sort((x, y) => x.orden - y.orden).map((sc) => [
      txt(sc.nombre), txt(sc.responsable_nombre), txt(sc.color), num(sc.cantidad_patrullas ?? sc.patrullas.length), num(sc.puntaje_total),
      sc.patrullas.map((p) => limpio(p.nombre)).join(', ') || '—', (juegos.get(sc.id) ?? []).join(', ') || '—',
    ]), { vacio: 'Sin sub campos' }));
  }
  bloques.push(...bloquesRankingSubcampos(rankingSc));
  return { titulo: 'SUB CAMPOS', bloques };
}

interface DatosFinanzas {
  caja: Carga<Awaited<ReturnType<typeof FinanzasActividadService.obtenerCaja>>>;
  fondos: Carga<Awaited<ReturnType<typeof FinanzasActividadService.listarFondos>>>;
  aportes: Carga<Awaited<ReturnType<typeof FinanzasActividadService.listarAportes>>>;
  liquidacion: Carga<Awaited<ReturnType<typeof LiquidacionActividadService.obtenerEstado>>>;
  dashPresupuesto: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.obtenerDashboardPresupuesto>>>;
  detallePresupuesto: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.obtenerDetallePresupuesto>>>;
  anuladas: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.listarComprasAnuladas>>>;
  donaciones: ReporteFinancieroDonacionDestino[];
}

function seccionFinanzas(ctx: Contexto, d: DatosFinanzas): ExpedienteSeccion {
  const bloques: ExpedienteBloque[] = [];

  if (d.caja.ok) {
    const c = d.caja.valor;
    bloques.push(campos('Caja de la actividad', [
      ['Ingresos totales', monto(c.ingresos.total)],
      ['Cuotas de scouts', monto(c.ingresos.cuotas_scouts)],
      ['Cuotas de externos', monto(c.ingresos.cuotas_externas)],
      ['Capital', monto(c.ingresos.capital)],
      ['Cuotas esperadas', monto(c.cuotas_esperadas)],
      ['Gastos totales', monto(c.gastos.total)],
      ['Gastos - compras directas', monto(c.gastos.compras)],
      ['Gastos - ítems', monto(c.gastos.items)],
      ['Devoluciones', monto(c.devoluciones)],
      ['Ajustes de arqueo', monto(c.ajustes_arqueo)],
      ['SALDO', monto(c.saldo)],
      ['Por devolver (total)', monto(c.por_devolver.total)],
      ['Por devolver a tesorería', monto(c.por_devolver.tesoreria)],
      ['Por devolver a personas', monto(c.por_devolver.personas)],
      ['Donaciones con destino recibidas', monto(c.restringido.recibido)],
      ['Donaciones aplicadas', monto(c.restringido.aplicado)],
      ['Donaciones por aplicar', monto(c.restringido.por_aplicar)],
      ['Disponible libre', monto(c.restringido.disponible_libre)],
    ]));
    bloques.push(tabla('Capital por origen', cols([['Origen', 8], ['Monto', 3, 'right']]),
      c.ingresos.capital_por_origen.map((o) => [txt(o.nombre), monto(o.monto)]), { vacio: 'Sin capital' }));
    bloques.push(campos('Costo real de la actividad', [
      ['Desembolso', monto(c.costo_real.desembolso)],
      ['Aportes en especie', monto(c.costo_real.especie)],
      ['Costo real total', monto(c.costo_real.total)],
      ['Participantes', String(c.costo_real.participantes)],
      ['Costo por participante', montoONulo(c.costo_real.por_participante)],
      ['Aportes sin valorizar', String(c.costo_real.aportes_sin_valorizar)],
      ...c.costo_real.especie_por_modalidad.map((m) => [`Especie - ${limpio(m.modalidad)}`, monto(m.monto)] as [string, string]),
    ]));
  } else {
    bloques.push(aviso(`Caja: ${SIN_ACCESO}`));
  }

  if (d.fondos.ok) {
    const fondos = d.fondos.valor;
    bloques.push(tabla('Ingresos de capital (adelantos, préstamos, donaciones)', cols([
      ['Fecha', 2.5], ['Origen', 3.5], ['Concepto', 5], ['Contraparte', 4], ['Método', 2.5], ['N° operación', 2.5],
      ['Monto', 2.5, 'right'], ['Destino', 4], ['Aplicado', 2.5, 'right'], ['Por aplicar', 2.5, 'right'], ['Notas', 4],
    ]), fondos.map((f) => [
      fecha(f.fecha), txt(f.origen_nombre), txt(f.concepto), txt(f.contraparte), txt(f.metodo_pago), txt(f.numero_operacion),
      monto(f.monto), f.destino ? `${limpio(f.destino.destino)}${f.destino.rubro_nombre ? ` (${limpio(f.destino.rubro_nombre)})` : ''}` : 'Libre',
      f.destino ? monto(f.destino.aplicado) : '—', f.destino ? monto(f.destino.por_aplicar) : '—', txt(f.notas),
    ]), { total: ['TOTAL', '', '', '', '', '', monto(sumar(fondos, (f) => f.monto)), '', '', '', ''], vacio: 'Sin ingresos de capital' }));

    const prestamos = fondos.filter((f) => f.prestamo);
    if (prestamos.length) {
      bloques.push(tabla('Préstamos y adelantos', cols([
        ['Concepto', 5], ['Contraparte', 4], ['Monto', 2.5, 'right'], ['Estado', 2.5], ['Devuelto', 2.5, 'right'], ['Pendiente', 2.5, 'right'], ['Vencimiento', 2.5],
      ]), prestamos.map((f) => [
        txt(f.concepto), txt(f.contraparte), monto(f.monto), txt(f.prestamo!.estado), monto(f.prestamo!.monto_devuelto),
        monto(f.prestamo!.saldo_pendiente), fecha(f.prestamo!.fecha_vencimiento),
      ])));
      bloques.push(tabla('Devoluciones', cols([['Préstamo', 6], ['Fecha', 2.5], ['Monto', 2.5, 'right'], ['Método', 3], ['Comprobante', 2, 'center'], ['Notas', 6]]),
        prestamos.flatMap((f) => f.prestamo!.devoluciones.map((dv) => [
          txt(f.concepto), fecha(dv.fecha), monto(dv.monto), txt(dv.metodo_pago), siNo(dv.comprobante_url), txt(dv.notas),
        ])), { vacio: 'Sin devoluciones' }));
    }
  } else {
    bloques.push(aviso(`Ingresos de capital: ${SIN_ACCESO}`));
  }

  if (d.donaciones.length) {
    bloques.push(tabla('Donaciones con destino y gastos aplicados', cols([
      ['Donación', 5], ['Donante', 4], ['Destino', 5], ['Gasto financiado', 6], ['Fecha', 2.5], ['Monto aplicado', 3, 'right'],
    ]), d.donaciones.flatMap((dn) => [
      [`${limpio(dn.concepto)} (${monto(dn.monto)})`, txt(dn.donante), txt(dn.destino), `Aplicado ${monto(dn.aplicado)} · Por aplicar ${monto(dn.porAplicar)}`, '', ''],
      ...dn.gastos.map((g) => ['', '', '', txt(g.concepto), g.fecha, monto(g.monto)]),
    ])));
  }

  if (d.dashPresupuesto.ok) {
    const p = d.dashPresupuesto.valor;
    bloques.push(campos('Presupuesto (Menú + Materiales + Logística)', [
      ['Total estimado', monto(p.total_estimado)],
      ['Total real', monto(p.total_real)],
      ['Pendiente', monto(p.total_pendiente)],
      ['Diferencia global', monto(p.diferencia_global)],
      ['Ahorro', monto(p.ahorro)],
      ['Sobrecosto', monto(p.sobrecosto)],
      ['Ítems totales', String(p.total_items)],
      ['Ítems comprados', String(p.items_comprados)],
      ['Ítems pendientes', String(p.items_pendientes)],
      ['Ítems donados', num(p.items_donados ?? 0)],
      ['Total donado (estimado)', monto(p.total_donado)],
      ['Comprobantes', String(p.total_vouchers)],
      ['Avance', pct(p.porcentaje_avance)],
    ]));
    bloques.push(tabla('Presupuesto por rubro', cols([
      ['Rubro', 5], ['Ítems', 1.5, 'center'], ['Comprados', 2, 'center'], ['Pendientes', 2, 'center'], ['Donados', 2, 'center'],
      ['Estimado', 3, 'right'], ['Real', 3, 'right'], ['Donado', 3, 'right'], ['Diferencia', 3, 'right'], ['Comprob.', 1.5, 'center'], ['Avance', 2, 'right'],
    ]), p.por_categoria.map((c) => [
      txt(c.nombre ?? ctx.rubro(c.categoria)), num(c.total_items ?? c.items_count), num(c.items_comprados), num(c.items_pendientes), num(c.items_donados ?? 0),
      monto(c.total_estimado), monto(c.total_real), monto(c.total_donado), monto(c.diferencia), num(c.vouchers ?? 0), pct(c.porcentaje_avance),
    ])));
  } else {
    bloques.push(aviso(`Presupuesto: ${SIN_ACCESO}`));
  }

  if (d.detallePresupuesto.ok) {
    const items = d.detallePresupuesto.valor;
    bloques.push(tabla('Detalle de ítems del presupuesto', cols([
      ['Sección', 2.5], ['Rubro', 3], ['Modalidad', 2.5], ['Concepto', 5], ['Unidad', 2], ['Cant. est.', 2, 'right'], ['P. est.', 2.5, 'right'],
      ['Subt. est.', 2.5, 'right'], ['Cant. real', 2, 'right'], ['P. real', 2.5, 'right'], ['Subt. real', 2.5, 'right'], ['Estado', 2.5],
      ['Proveedor / lugar', 3.5], ['F. compra', 2.5], ['Comprob.', 1.5, 'center'],
    ]), items.map((it) => [
      txt(it.tipo_item), txt(it.rubro_nombre ?? ctx.rubro(it.categoria)), txt(ctx.modalidad(it.origen)), txt(it.concepto), txt(it.unidad),
      num(it.cantidad_estimada), monto(it.precio_estimado), monto(it.subtotal_estimado), num(it.cantidad_real), monto(it.precio_real),
      monto(it.subtotal_real), txt(it.estado), txt(it.proveedor || it.lugar_compra), fecha(it.fecha_compra), String(it.total_vouchers ?? 0),
    ]), {
      total: ['TOTAL', '', '', '', '', '', '', monto(sumar(items, (i) => i.subtotal_estimado)), '', '', monto(sumar(items, (i) => (i.comprado ? i.subtotal_real : 0))), '', '', '', ''],
      vacio: 'Sin ítems',
    }));
  } else {
    bloques.push(aviso(`Detalle de presupuesto: ${SIN_ACCESO}`));
  }

  const compras = ctx.actividad.compras ?? [];
  bloques.push(tabla('Compras directas (gastos)', cols([
    ['Fecha', 2.5], ['Concepto', 5], ['Descripción', 4], ['Rubro', 3], ['Cant.', 1.5, 'right'], ['P. unit.', 2.5, 'right'], ['Total', 2.5, 'right'],
    ['Proveedor', 3.5], ['Comprobante', 3.5], ['Método', 2.5], ['Notas', 4],
  ]), compras.map((c) => [
    fecha(c.fecha_compra), txt(c.concepto), txt(c.descripcion), txt(ctx.rubro(c.categoria)), num(c.cantidad), monto(c.precio_unitario),
    monto(c.monto_total), txt(c.proveedor), txt([c.tipo_comprobante, c.numero_comprobante].filter(Boolean).join(' ')), txt(c.metodo_pago), txt(c.notas),
  ]), { total: ['TOTAL', '', '', '', '', '', monto(sumar(compras, (c) => c.monto_total)), '', '', '', ''], vacio: 'Sin compras directas' }));

  if (d.anuladas.ok && d.anuladas.valor.length) {
    bloques.push(tabla('Compras anuladas', cols([
      ['Fecha compra', 2.5], ['Concepto', 5], ['Proveedor', 3.5], ['Monto', 2.5, 'right'], ['Motivo', 6], ['Anulado por', 3.5], ['Anulado el', 3],
    ]), d.anuladas.valor.map((c) => [
      fecha(c.fecha_compra), txt(c.concepto), txt(c.proveedor), monto(c.monto_total), txt(c.motivo), txt(c.anulado_por_nombre), fechaHora(c.anulado_at),
    ])));
  }

  if (d.aportes.ok) {
    bloques.push(tabla('Aportes en especie (donados / prestados)', cols([
      ['Ítem', 5], ['Sección', 3], ['Aportante', 4], ['Modalidad', 3], ['Cantidad', 2.5, 'right'], ['Valor unit.', 2.5, 'right'], ['Valor total', 2.5, 'right'], ['Constancias', 2, 'center'],
    ]), d.aportes.valor.map((a) => [
      txt(a.concepto), txt(a.seccion), txt(a.aportante), txt(a.modalidad), `${Number(a.cantidad)} ${limpio(a.unidad)}`.trim(),
      montoONulo(a.valor_referencial_unitario), montoONulo(a.valor_total), String(a.constancias),
    ]), { vacio: 'Sin aportes en especie' }));
  }

  if (d.liquidacion.ok) {
    const l = d.liquidacion.valor;
    const v = l.vigente;
    bloques.push(campos('Liquidación (acta de cierre)', [
      ['Estado de la actividad', txt(l.estado_actividad)],
      ['Puede liquidarse', siNo(l.puede_liquidar)],
      ['Liquidada', v ? `Sí, ${fechaHora(v.liquidado_at)} por ${txt(v.liquidado_por_nombre)}` : 'No'],
      ['Saldo del sistema', v ? monto(v.saldo_sistema) : monto(l.revision.saldo_sistema)],
      ['Saldo contado', v ? monto(v.saldo_contado) : '—'],
      ['Diferencia de arqueo', v ? monto(v.diferencia) : '—'],
      ['Destino del saldo', txt(v?.destino_saldo)],
      ['Observación', txt(v?.observacion)],
      ['Revisión: cuotas pendientes', monto(l.revision.cuotas_pendientes)],
      ['Revisión: por devolver', monto(l.revision.por_devolver)],
      ['Revisión: donaciones por aplicar', monto(l.revision.donaciones_por_aplicar)],
      ['Revisión: aportes sin valorizar', String(l.revision.aportes_sin_valorizar)],
    ]));
    if (l.historial.length) {
      bloques.push(tabla('Historial de liquidaciones reabiertas', cols([
        ['Liquidada el', 3], ['Por', 4], ['Saldo sistema', 2.5, 'right'], ['Contado', 2.5, 'right'], ['Diferencia', 2.5, 'right'],
        ['Reabierta el', 3], ['Reabierta por', 4], ['Motivo', 6],
      ]), l.historial.map((h) => [
        fechaHora(h.liquidado_at), txt(h.liquidado_por_nombre), monto(h.saldo_sistema), monto(h.saldo_contado), monto(h.diferencia),
        fechaHora(h.reabierta_at), txt(h.reabierta_por_nombre), txt(h.motivo_reapertura),
      ])));
    }
  } else {
    bloques.push(aviso(`Liquidación: ${SIN_ACCESO}`));
  }

  return { titulo: 'FINANZAS', bloques };
}

function seccionMenu(ctx: Contexto): ExpedienteSeccion {
  const { actividad: a, ingredientes } = ctx;
  const patrulla = new Map(a.patrullas_actividad.map((p) => [p.id, limpio(p.nombre)]));
  const orden = TIPOS_COMIDA_ACTIVIDAD.map((t) => t.value);
  const menu = [...a.menu].sort((x, y) => x.dia - y.dia || orden.indexOf(x.tipo_comida) - orden.indexOf(y.tipo_comida));
  const comida = (t: string) => etiqueta(TIPOS_COMIDA_ACTIVIDAD, t);

  const filasIng: string[][] = [];
  let sinAcceso = false;
  menu.forEach((m) => {
    const lista = ingredientes.get(m.id);
    if (lista === null) sinAcceso = true;
    (lista ?? []).forEach((i) => filasIng.push([
      `Día ${m.dia} · ${comida(m.tipo_comida)}`, txt(m.nombre_plato), txt(i.nombre), num(i.cantidad), txt(i.unidad), monto(i.precio_unitario),
      monto(i.subtotal), num(i.cantidad_comprada), i.precio_unitario_real != null ? monto(i.precio_unitario_real) : '—',
      i.subtotal_real != null ? monto(i.subtotal_real) : '—', etiqueta(ESTADOS_COMPRA_INGREDIENTE, i.estado_compra),
      txt(i.proveedor || i.lugar_compra), siNo(i.es_opcional), txt([i.notas, i.notas_compra].filter(Boolean).join(' / ')),
    ]));
  });
  const todos = [...ingredientes.values()].flatMap((l) => l ?? []);

  return {
    titulo: 'MENÚ',
    bloques: [
      tabla('Platos', cols([
        ['Día', 1.5, 'center'], ['Comida', 2.5], ['Plato', 5], ['Descripción', 6], ['Responsable cocina', 4], ['Patrulla cocina', 3], ['Consideraciones dietéticas', 5],
      ]), menu.map((m) => [
        String(m.dia), comida(m.tipo_comida), txt(m.nombre_plato), txt(m.descripcion), txt(m.responsable_cocina),
        txt(m.patrulla_cocina_id ? patrulla.get(m.patrulla_cocina_id) : ''), txt(m.consideraciones_dieteticas),
      ]), { vacio: 'Sin menú registrado' }),
      tabla('Ingredientes', cols([
        ['Comida', 3.5], ['Plato', 4], ['Ingrediente', 4], ['Cant.', 1.5, 'right'], ['Unidad', 2], ['P. unit.', 2.5, 'right'], ['Subtotal', 2.5, 'right'],
        ['Cant. comprada', 2, 'right'], ['P. real', 2.5, 'right'], ['Subt. real', 2.5, 'right'], ['Estado', 2.5], ['Proveedor / lugar', 3.5], ['Opc.', 1.5, 'center'], ['Notas', 4],
      ]), filasIng, {
        total: ['TOTAL', '', '', '', '', '', monto(sumar(todos, (i) => i.subtotal)), '', '', monto(sumar(todos, (i) => i.subtotal_real ?? 0)), '', '', '', ''],
        vacio: 'Sin ingredientes',
      }),
      ...(sinAcceso ? [aviso('Algunos ingredientes no se pudieron cargar.')] : []),
    ],
  };
}

function seccionLogistica(
  ctx: Contexto,
  logistica: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.listarLogistica>>>,
): ExpedienteSeccion {
  if (!logistica.ok) return { titulo: 'LOGÍSTICA', bloques: [aviso(SIN_ACCESO)] };
  const items = logistica.valor;
  return {
    titulo: 'LOGÍSTICA',
    bloques: [
      tabla('Ítems de logística (planificado)', cols([
        ['Ítem', 5], ['Categoría', 3], ['Modalidad', 3], ['Cant.', 1.5, 'right'], ['Unidad', 2], ['P. unit.', 2.5, 'right'], ['Subtotal', 2.5, 'right'],
        ['Días alq.', 1.5, 'center'], ['Costo alquiler', 2.5, 'right'], ['Estado', 2.5], ['Crítico', 1.5, 'center'], ['Responsable', 3.5],
        ['F. necesaria', 2.5], ['F. devolución', 2.5],
      ]), items.map((l) => [
        txt(l.nombre), txt(ctx.categoriaLog(l.categoria)), txt(ctx.modalidad(l.tipo_costo)), num(l.cantidad), txt(l.unidad), monto(l.precio_unitario),
        monto(l.subtotal), num(l.dias_alquiler), monto(l.costo_total_alquiler), etiqueta(ESTADOS_LOGISTICA, l.estado), siNo(l.es_critico),
        txt(l.responsable_id ? ctx.staffPorPersona.get(l.responsable_id) : ''), fecha(l.fecha_necesaria), fecha(l.fecha_devolucion),
      ]), { total: ['TOTAL', '', '', '', '', '', monto(sumar(items, (l) => l.subtotal)), '', monto(sumar(items, (l) => l.costo_total_alquiler)), '', '', '', '', ''], vacio: 'Sin ítems de logística' }),
      tabla('Ítems de logística (proveedor, compra real y notas)', cols([
        ['Ítem', 5], ['Proveedor', 4], ['Contacto', 3], ['Cant. real', 2, 'right'], ['P. real', 2.5, 'right'], ['Subt. real', 2.5, 'right'],
        ['Lugar de compra', 3.5], ['Descripción', 5], ['Notas', 4], ['Notas de compra', 4],
      ]), items.map((l) => [
        txt(l.nombre), txt(l.proveedor_nombre), txt(l.proveedor_contacto), num(l.cantidad_real), montoONulo(l.precio_unitario_real),
        montoONulo(l.subtotal_real), txt(l.lugar_compra), txt(l.descripcion), txt(l.notas), txt(l.notas_compra),
      ]), { total: ['TOTAL', '', '', '', '', monto(sumar(items, (l) => l.subtotal_real ?? 0)), '', '', '', ''], vacio: 'Sin ítems de logística' }),
    ],
  };
}

function seccionInventario(
  inventario: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.listarInventario>>>,
  dash: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.dashboardInventario>>>,
): ExpedienteSeccion {
  const bloques: ExpedienteBloque[] = [];
  if (dash.ok) {
    const d = dash.valor;
    bloques.push(campos('Resumen de inventario', [
      ['Total de ítems', num(d.total_items)],
      ['Prestados', num(d.prestados)],
      ['Devueltos', num(d.devueltos)],
      ['Pendientes de devolución', num(d.pendientes_devolucion)],
      ['Dañados', num(d.dañados)],
    ]));
    bloques.push(tabla('Por categoría', cols([['Categoría', 6], ['Cantidad', 2, 'right']]), d.por_categoria.map((x) => [txt(x.categoria), num(x.cantidad)])));
    bloques.push(tabla('Por estado', cols([['Estado', 6], ['Cantidad', 2, 'right']]), d.por_estado.map((x) => [txt(x.estado), num(x.cantidad)])));
    bloques.push(tabla('Por grupo', cols([['Grupo', 6], ['Cantidad', 2, 'right'], ['Pendientes', 2, 'right']]), d.por_grupo.map((x) => [txt(x.grupo), num(x.cantidad), num(x.pendientes)])));
    bloques.push(tabla('Por prestador', cols([['Prestador', 6], ['Prestados', 2, 'right'], ['Devueltos', 2, 'right'], ['Pendientes', 2, 'right']]),
      d.por_prestador.map((x) => [txt(x.prestador), num(x.total_prestados), num(x.devueltos), num(x.pendientes)])));
  }
  if (inventario.ok) {
    bloques.push(tabla('Ítems de inventario', cols([
      ['Código', 2.5], ['Nombre', 5], ['Grupo', 2.5], ['Categoría', 2.5], ['Cant.', 1.5, 'right'], ['Tipo', 2], ['Prestado por', 3.5],
      ['Contacto', 3], ['Asignado a', 3.5], ['Tenedor actual', 3], ['Estado', 2.5], ['Condición', 2.5], ['Devuelto', 2.5], ['Observaciones', 4],
    ]), inventario.valor.map((i) => [
      txt(i.codigo_item), txt(i.nombre), txt(i.grupo), txt(i.categoria), num(i.cantidad), txt(i.tipo_propiedad), txt(i.prestado_por),
      txt(i.contacto_prestador), i.asignado_a ? `${limpio(i.asignado_a)}${i.tipo_asignacion ? ` (${i.tipo_asignacion})` : ''}` : '—',
      txt(i.tenedor_actual), txt(i.estado), txt(i.condicion), i.devuelto ? `Sí ${fecha(i.fecha_devolucion)}` : 'No',
      txt([i.observaciones, i.notas_devolucion].filter(Boolean).join(' / ')),
    ]), { vacio: 'Sin ítems de inventario' }));
  }
  if (!dash.ok || !inventario.ok) bloques.push(aviso(`Parte del inventario: ${SIN_ACCESO}`));
  return { titulo: 'INVENTARIO', bloques };
}

function seccionPuntajes(ctx: Contexto, config: Carga<ConfigSc>, rankingSc: Carga<RankingSc>): ExpedienteSeccion {
  const { actividad: a, nombreSubcampo } = ctx;
  const ranking = agruparRanking(a.puntajes);
  const puestos = puestosConEmpate(ranking);
  const grupo = new Map(a.patrullas_actividad.map((p) => [p.id, nombreGrupoPatrulla(p.grupo_nombre)]));
  const detalle = [...a.puntajes].sort((x, y) =>
    (x.bloque_nombre ?? '').localeCompare(y.bloque_nombre ?? '') || Number(y.puntaje) - Number(x.puntaje));

  return {
    titulo: 'PUNTAJES',
    bloques: [
      ...(config.ok ? [campos(undefined, [
        ['Forma de puntuar', ESTRATEGIAS[config.valor.modoPuntaje]?.titulo ?? config.valor.modoPuntaje],
        ['Puntos por puesto', config.valor.puntosPorPuesto?.map((p, i) => `${i + 1}°: ${p}`).join(' · ') || '—'],
        ['Registros de puntaje', String(a.puntajes.length)],
      ] as [string, string][])] : []),
      tabla('Ranking general', cols([['Puesto', 1, 'center'], ['Patrulla', 6], ['Grupo', 6], ['Juegos', 2, 'center'], ['Total', 2, 'right']]),
        ranking.map((r, i) => [String(puestos[i]), txt(r.nombre), grupo.get(r.id) ?? '—', String(r.juegos), String(r.total)]),
        { vacio: 'Sin puntajes registrados' }),
      ...bloquesRankingSubcampos(rankingSc),
      tabla('Detalle de puntajes por juego', cols([['Juego / bloque', 6], ['Patrulla', 5], ['Sub campo', 4], ['Puntaje', 2, 'right'], ['Observaciones', 7]]),
        detalle.map((p) => [
          txt(p.bloque_nombre), txt(p.patrulla_nombre), txt(p.subcampo_id ? nombreSubcampo.get(p.subcampo_id) : ''), num(p.puntaje), txt(p.observaciones),
        ]), { vacio: 'Sin puntajes registrados' }),
    ],
  };
}

function seccionIndicadores(
  ctx: Contexto,
  caja: DatosFinanzas['caja'],
  dashPresupuesto: DatosFinanzas['dashPresupuesto'],
  dashInventario: Carga<Awaited<ReturnType<typeof ActividadesExteriorService.dashboardInventario>>>,
): ExpedienteSeccion {
  const { actividad: a, externos, pagosExternos } = ctx;
  const totalExternos = externos?.participantes.length ?? 0;
  const ext = totalesPagosExternos(pagosExternos);
  const esperado = caja.ok ? caja.valor.cuotas_esperadas
    : sumar(a.participantes, (p) => p.monto_a_pagar ?? a.costo_por_participante ?? 0) + ext.esperado;
  const recaudado = caja.ok ? caja.valor.ingresos.cuotas_scouts + caja.valor.ingresos.cuotas_externas
    : sumar(a.participantes, (p) => p.monto_pagado) + ext.recaudado;
  const porAutorizacion = new Map<string, number>();
  a.participantes.forEach((p) => porAutorizacion.set(p.estado_autorizacion || 'PENDIENTE', (porAutorizacion.get(p.estado_autorizacion || 'PENDIENTE') ?? 0) + 1));

  return {
    titulo: 'REPORTES E INDICADORES',
    bloques: [
      campos('Indicadores', [
        ['Participantes (total)', String(a.participantes.length + totalExternos)],
        ['Scouts del grupo', String(a.participantes.length)],
        ['Externos', String(totalExternos)],
        ['Staff', String(a.staff.length)],
        ['Scouts confirmados', String(a.participantes.filter((p) => p.confirmado).length)],
        ['Pagos completos', String(a.participantes.filter((p) => p.pagado_completo).length)],
        ['Cuotas esperadas', monto(esperado)],
        ['Cuotas recaudadas', monto(recaudado)],
        ['% recaudación', esperado > 0 ? pct((recaudado / esperado) * 100) : '—'],
        ['Presupuesto estimado', dashPresupuesto.ok ? monto(dashPresupuesto.valor.total_estimado) : '—'],
        ['Presupuesto ejecutado', dashPresupuesto.ok ? monto(dashPresupuesto.valor.total_real) : '—'],
        ['Avance de compras', dashPresupuesto.ok ? pct(dashPresupuesto.valor.porcentaje_avance) : '—'],
        ['Saldo de caja', caja.ok ? monto(caja.valor.saldo) : '—'],
        ['Ítems de inventario', dashInventario.ok ? num(dashInventario.valor.total_items) : '—'],
        ['Programas / bloques', `${a.programas.length} / ${sumar(a.programas, (p) => p.bloques.length)}`],
        ['Platos de menú', String(a.menu.length)],
      ]),
      tabla('Autorizaciones de scouts por estado', cols([['Estado', 6], ['Cantidad', 2, 'right']]),
        [...porAutorizacion.entries()].map(([estado, n]) => [estado, String(n)])),
    ],
  };
}
