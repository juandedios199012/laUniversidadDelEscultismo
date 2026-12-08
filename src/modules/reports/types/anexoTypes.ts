/**
 * Tipos de datos para los Anexos PDF del módulo Aire Libre (Anexo 1, 3, 4).
 * Se arman en `anexosAireLibreService.ts` a partir de
 * `ActividadExteriorCompleta` + Aprobadores + Jefe de Grupo
 * (módulo Dirigentes) — los templates solo reciben estos objetos ya listos.
 */

/** Jefe de Grupo (módulo Dirigentes) y su Grupo Scout. */
export interface JefeGrupoAnexo {
  nombre?: string;
  dni?: string;
  cargo?: string;
  firmaBase64?: string;
  /** Ej: "Grupo Scout Lima 12" */
  nombreGrupo?: string;
  /** Ej: "Lima" */
  localidad?: string;
  /** Ej: "Lima 12" */
  localidadNumeral?: string;
}

export interface Anexo1Data {
  /** Aprobador a quien va dirigida la solicitud */
  destinatario?: { nombre: string; cargo: string };
  jefeGrupo: JefeGrupoAnexo;
  nombreActividad: string;
  tipoActividad: string;
  ramas?: string;
  lugar: string;
  /** Mismo formato que el Anexo 4 (fechas y horas de la actividad) */
  fechaHora: string;
  /** Responsables, por rol, igual que el Anexo 4 */
  director?: string;
  dirigenteResponsable?: string;
  adultosAcompanantes?: string;
  colaborador?: string;
  costoPorParticipante: number;
  responsableSaludSeguridad?: string;
  responsableSFH?: string;
  /** ISO "YYYY-MM-DD" */
  fechaDocumento: string;
}

export interface Anexo3Joven {
  nombreCompleto: string;
  dni?: string;
  edad?: number;
  codigoAsociado?: string;
  contactoEmergencia?: string;
  numeroContacto?: string;
}

export interface Anexo3Adulto {
  nombreCompleto: string;
  dni?: string;
  edad?: number;
  rol: string;
  codigoAsociado?: string;
  telefono?: string;
}

export interface Anexo3Data {
  nombreActividad: string;
  fecha: string;
  rama?: string;
  miembrosJuveniles: Anexo3Joven[];
  adultosVoluntarios: Anexo3Adulto[];
}

export interface Anexo4Data {
  nombreActividad: string;
  lugar: string;
  fechaInicio: string;
  fechaFin: string;
  horaConcentracion?: string;
  horaFin?: string;
  costoPorParticipante: number;
  presupuestoReal?: number;
  director?: string;
  dirigenteResponsable?: string;
  adultosAcompanantes?: string;
  colaborador?: string;
  adultoResponsable?: string;
  fechaDocumento: string;
  equipamientoObligatorio?: string;
  equipamientoOpcional?: string;
  recomendaciones?: string;
  /** Textos configurados (Aire Libre → Textos Anexo 4). Sin valor → textos por defecto. */
  declaraciones?: string[];
  itemsQueLlevarDefault?: string[];
}

export interface ReporteFinancieroIngreso {
  nombre: string;
  cuota: number;
  pagado: number;
}

export interface ReporteFinancieroCategoria {
  categoria: string;
  estimado: number;
  real: number;
}

export interface ReporteFinancieroItem {
  categoria: string;
  origen?: string;
  concepto: string;
  cantidad: number;
  unidad?: string;
  precioUnitario: number;
  subtotalEstimado: number;
  subtotalReal: number;
  proveedor?: string;
}

export interface ReporteFinancieroCompra {
  fecha: string;
  concepto: string;
  categoria?: string;
  proveedor?: string;
  comprobante?: string;
  monto: number;
}

/** Donación con destino y los gastos que financió (rendición al donante). */
export interface ReporteFinancieroDonacionDestino {
  concepto: string;
  donante?: string;
  destino: string;
  monto: number;
  aplicado: number;
  porAplicar: number;
  gastos: { fecha: string; concepto: string; monto: number }[];
}

/** Aporte en especie de terceros valorizado (no movió la caja). */
export interface ReporteFinancieroAporte {
  concepto: string;
  seccion: string;
  aportante?: string;
  modalidad: string;
  cantidad: string;
  valorTotal: number | null;
}

/** Costo real = desembolso + aportes en especie valorizados. */
export interface ReporteFinancieroCostoReal {
  desembolso: number;
  especie: number;
  total: number;
  participantes: number;
  porParticipante: number | null;
  sinValorizar: number;
}

export interface ReporteFinancieroData {
  nombreActividad: string;
  lugar: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  fechaDocumento: string;
  costoPorParticipante: number;
  // Resumen
  cuotasEsperadas: number;
  /** Cuotas cobradas (scouts + patrullas externas). */
  recaudado: number;
  /** Capital: adelantos de tesorería, préstamos, donaciones y otros (199). */
  capital?: number;
  /** Devuelto de adelantos y préstamos (sale de la caja). */
  devoluciones?: number;
  /** Adelantos y préstamos que falta devolver. */
  porDevolver?: number;
  /** Sobrantes (+) y faltantes (−) de arqueo registrados al liquidar (206). */
  ajustesArqueo?: number;
  /** Liquidación vigente (acta de cierre), si la actividad está liquidada. */
  liquidacion?: {
    fecha: string;
    por: string | null;
    saldoSistema: number;
    saldoContado: number;
    diferencia: number;
    observacion: string | null;
    destinoSaldo: string | null;
  };
  totalEstimado: number;
  totalGastado: number;
  totalPendienteCompra: number;
  // Detalle
  ingresos: ReporteFinancieroIngreso[];
  categorias: ReporteFinancieroCategoria[];
  itemsComprados: ReporteFinancieroItem[];
  comprasDirectas: ReporteFinancieroCompra[];
  itemsPendientes: ReporteFinancieroItem[];
  /** Sin permiso de caja no se incluyen. */
  costoReal?: ReporteFinancieroCostoReal;
  donacionesConDestino?: ReporteFinancieroDonacionDestino[];
  aportesEspecie?: ReporteFinancieroAporte[];
}

// ============= EXPEDIENTE COMPLETO DE ACTIVIDAD =============
// Todas las pestañas de una actividad de Aire Libre en un solo PDF.
// El servicio ya entrega textos listos; la plantilla solo los dibuja.

export interface ExpedienteColumna {
  label: string;
  /** Porcentaje del ancho, p. ej. "12%". */
  width: string;
  align?: 'left' | 'right' | 'center';
}

export type ExpedienteBloque =
  | { tipo: 'campos'; titulo?: string; campos: [string, string][] }
  | { tipo: 'texto'; titulo: string; texto: string }
  | { tipo: 'tabla'; titulo?: string; columnas: ExpedienteColumna[]; filas: string[][]; total?: string[]; vacio?: string }
  | { tipo: 'aviso'; texto: string };

export interface ExpedienteSeccion {
  /** Nombre de la pestaña, p. ej. "PROGRAMA". */
  titulo: string;
  bloques: ExpedienteBloque[];
}

export interface ExpedienteActividadData {
  nombreActividad: string;
  codigo?: string;
  estado: string;
  fechas: string;
  lugar: string;
  fechaDocumento: string;
  secciones: ExpedienteSeccion[];
}
