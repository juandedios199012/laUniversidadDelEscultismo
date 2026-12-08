/**
 * Excel de Scouts ("Scouts Excel Completo"): una hoja por paso del registro.
 * El formato (colores, bordes, filtros, fechas reales) lo da excelLibro.ts;
 * aquí solo se definen las columnas y filas de cada hoja.
 *
 * Hojas: Resumen · 1. Datos Personales · 2. Contacto · 3. Familiar ·
 * 4. Educación · 5. Religión · 6. Salud · 7. Scout
 */

import type ExcelJS from 'exceljs';
import { getFechaActual } from '@/utils/dateUtils';
import { calculateAge } from '@/lib/utils';
import {
  COLORES_EXCEL as C,
  aFecha,
  agregarHoja,
  agregarHojaCampos,
  contarPor,
  descargarLibro,
  nuevoLibro,
  type ColumnaExcel,
} from './excelLibro';

// ============================================
// Types
// ============================================

export interface ScoutExcelData {
  // Identificación
  id: string;
  estado: string;
  
  // Datos Personales (Step 1)
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string;
  edad: number;
  sexo: string;
  tipo_documento: string;
  numero_documento: string;
  
  // Contacto Scout (Step 2)
  celular: string;
  celular_secundario?: string;
  telefono?: string;
  correo?: string;
  correo_secundario?: string;
  correo_institucional?: string;
  
  // Ubicación (Step 2)
  direccion?: string;
  direccion_completa?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
  codigo_postal?: string;
  ubicacion_latitud?: number | null;
  ubicacion_longitud?: number | null;
  
  // Educación (Step 4)
  centro_estudio?: string;
  anio_estudios?: string;
  ocupacion?: string;
  centro_laboral?: string;
  
  // Religión (Step 5)
  religion?: string;
  
  // Salud (Step 6)
  grupo_sanguineo?: string;
  factor_sanguineo?: string;
  seguro_medico?: string;
  tipo_discapacidad?: string;
  carnet_conadis?: string;
  descripcion_discapacidad?: string;
  
  // Scout/Academia (Step 7)
  rama_actual?: string;
  patrulla?: string;
  cargo_patrulla?: string;
  fecha_ingreso?: string;
  codigo_asociado: string;
  
  // Familiares (array dinámico) (Step 3)
  familiares?: FamiliarExcelData[];
}

export interface FamiliarExcelData {
  id?: string;
  nombres: string;
  apellidos: string;
  parentesco: string;
  celular?: string;
  celular_secundario?: string;
  telefono?: string;
  correo?: string;
  correo_secundario?: string;
  profesion?: string;
  centro_laboral?: string;
  cargo?: string;
  es_contacto_emergencia?: boolean;
  es_autorizado_recoger?: boolean;
  es_apoderado?: boolean;
  direccion?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
}

export interface ExcelGenerationResult {
  success: boolean;
  fileName?: string;
  error?: string;
}

type Scout = ScoutExcelData;
type Hoja = (wb: ExcelJS.Workbook, scouts: Scout[]) => void;

const edad = (s: Scout) => s.edad || calculateAge(s.fecha_nacimiento);
const nombreCompleto = (s: Scout) => `${s.nombres} ${s.apellidos}`;

/** Columnas que identifican al scout en cada hoja. */
const IDENTIDAD: ColumnaExcel[] = [
  { titulo: 'Código Asociado', ancho: 14 }, { titulo: 'Nombres', ancho: 20 }, { titulo: 'Apellidos', ancho: 20 },
];
const identidad = (s: Scout) => [s.codigo_asociado, s.nombres, s.apellidos];

// ============================================
// Hojas
// ============================================

const hojaResumen: Hoja = (wb, scouts) => {
  const familiares = scouts.flatMap((s) => s.familiares ?? []);
  const grupo = (seccion: string, conteo: [string, number][]) =>
    conteo.map(([campo, valor]) => ({ seccion, campo, valor, tipo: 'entero' as const }));

  agregarHojaCampos(wb, 'Resumen', [
    { seccion: 'Reporte', campo: 'Reporte de Scouts', valor: 'Grupo Scout Lima 12', destacado: true },
    { seccion: 'Reporte', campo: 'Generado', valor: new Date().toLocaleString('es-PE') },
    { seccion: 'Totales', campo: 'Total Scouts', valor: scouts.length, tipo: 'entero', destacado: true },
    { seccion: 'Totales', campo: 'Scouts Activos', valor: scouts.filter((s) => s.estado === 'ACTIVO').length, tipo: 'entero' },
    { seccion: 'Totales', campo: 'Scouts Inactivos', valor: scouts.filter((s) => s.estado !== 'ACTIVO').length, tipo: 'entero' },
    { seccion: 'Totales', campo: 'Familiares registrados', valor: familiares.length, tipo: 'entero' },
    { seccion: 'Totales', campo: 'Contactos de emergencia', valor: familiares.filter((f) => f.es_contacto_emergencia).length, tipo: 'entero' },
    ...grupo('Por rama', contarPor(scouts, (s) => s.rama_actual, 'Sin Rama')),
    ...grupo('Por sexo', contarPor(scouts, (s) => s.sexo, 'No especificado')),
    ...grupo('Por religión', contarPor(scouts, (s) => s.religion, 'No especificada')),
  ], { color: C.verde });
};

const hojaDatosPersonales: Hoja = (wb, scouts) => agregarHoja(wb, '1. Datos Personales', [
  { titulo: 'Código Asociado', ancho: 14 }, { titulo: 'Estado', ancho: 10 }, { titulo: 'Nombres', ancho: 20 },
  { titulo: 'Apellidos', ancho: 20 }, { titulo: 'Fecha Nacimiento', tipo: 'fecha', ancho: 15 }, { titulo: 'Edad', tipo: 'entero', ancho: 6 },
  { titulo: 'Sexo', ancho: 12 }, { titulo: 'Tipo Documento', ancho: 15 }, { titulo: 'Nro. Documento', ancho: 15 },
], scouts.map((s) => [
  s.codigo_asociado, s.estado, s.nombres, s.apellidos, aFecha(s.fecha_nacimiento), edad(s), s.sexo, s.tipo_documento, s.numero_documento,
]), { color: C.celeste });

const hojaContacto: Hoja = (wb, scouts) => agregarHoja(wb, '2. Contacto', [
  ...IDENTIDAD,
  { titulo: 'Celular', ancho: 12 }, { titulo: 'Cel. Secundario', ancho: 12 }, { titulo: 'Teléfono Fijo', ancho: 12 },
  { titulo: 'Email', ancho: 28 }, { titulo: 'Email Secundario', ancho: 28 }, { titulo: 'Email Institucional', ancho: 28 },
  { titulo: 'Dirección', ancho: 35 }, { titulo: 'Dir. Completa', ancho: 45 }, { titulo: 'Departamento', ancho: 15 },
  { titulo: 'Provincia', ancho: 15 }, { titulo: 'Distrito', ancho: 15 }, { titulo: 'Cód. Postal', ancho: 10 },
  { titulo: 'Latitud', tipo: 'numero', ancho: 14 }, { titulo: 'Longitud', tipo: 'numero', ancho: 14 },
], scouts.map((s) => [
  ...identidad(s), s.celular, s.celular_secundario, s.telefono, s.correo, s.correo_secundario, s.correo_institucional,
  s.direccion, s.direccion_completa, s.departamento, s.provincia, s.distrito, s.codigo_postal, s.ubicacion_latitud, s.ubicacion_longitud,
]), { color: C.purpura });

/** 1 fila por familiar. */
const hojaFamiliar: Hoja = (wb, scouts) => agregarHoja(wb, '3. Familiar', [
  { titulo: 'Código Asociado', ancho: 14 }, { titulo: 'Scout', ancho: 28 }, { titulo: 'Rama', ancho: 12 }, { titulo: 'Nº', tipo: 'entero', ancho: 5 },
  { titulo: 'Nombres', ancho: 20 }, { titulo: 'Apellidos', ancho: 20 }, { titulo: 'Parentesco', ancho: 12 },
  { titulo: 'Celular', ancho: 12 }, { titulo: 'Cel. Secundario', ancho: 12 }, { titulo: 'Teléfono', ancho: 12 },
  { titulo: 'Email', ancho: 28 }, { titulo: 'Email Sec.', ancho: 28 }, { titulo: 'Profesión', ancho: 20 },
  { titulo: 'Centro Laboral', ancho: 22 }, { titulo: 'Cargo', ancho: 15 }, { titulo: '¿Emergencia?', tipo: 'siNo', ancho: 12 },
  { titulo: '¿Autorizado?', tipo: 'siNo', ancho: 12 }, { titulo: '¿Apoderado?', tipo: 'siNo', ancho: 12 },
  { titulo: 'Dirección', ancho: 30 }, { titulo: 'Departamento', ancho: 15 }, { titulo: 'Provincia', ancho: 15 }, { titulo: 'Distrito', ancho: 15 },
], scouts.flatMap((s) => (s.familiares ?? []).map((f, i) => [
  s.codigo_asociado, nombreCompleto(s), s.rama_actual, i + 1, f.nombres, f.apellidos, f.parentesco,
  f.celular, f.celular_secundario, f.telefono, f.correo, f.correo_secundario, f.profesion, f.centro_laboral, f.cargo,
  !!f.es_contacto_emergencia, !!f.es_autorizado_recoger, !!f.es_apoderado, f.direccion, f.departamento, f.provincia, f.distrito,
])), { color: C.cian, vacio: 'Sin familiares registrados' });

const hojaEducacion: Hoja = (wb, scouts) => agregarHoja(wb, '4. Educación', [
  ...IDENTIDAD, { titulo: 'Rama', ancho: 12 }, { titulo: 'Centro de Estudio', ancho: 35 }, { titulo: 'Año de Estudios', ancho: 15 },
  { titulo: 'Ocupación', ancho: 20 }, { titulo: 'Centro Laboral', ancho: 30 },
], scouts.map((s) => [...identidad(s), s.rama_actual, s.centro_estudio, s.anio_estudios, s.ocupacion, s.centro_laboral]), { color: C.naranja });

const hojaReligion: Hoja = (wb, scouts) => agregarHoja(wb, '5. Religión', [
  ...IDENTIDAD, { titulo: 'Rama', ancho: 12 }, { titulo: 'Religión', ancho: 25 },
], scouts.map((s) => [...identidad(s), s.rama_actual, s.religion || 'No especificada']), { color: C.marron });

const hojaSalud: Hoja = (wb, scouts) => agregarHoja(wb, '6. Salud', [
  ...IDENTIDAD, { titulo: 'Edad', tipo: 'entero', ancho: 6 }, { titulo: 'Rama', ancho: 12 },
  { titulo: 'Grupo Sanguíneo', ancho: 15 }, { titulo: 'Factor RH', ancho: 10 }, { titulo: 'Tipo Sangre', ancho: 12 },
  { titulo: 'Seguro Médico', ancho: 20 }, { titulo: 'Tipo Discapacidad', ancho: 18 }, { titulo: 'Carnet CONADIS', ancho: 15 },
  { titulo: 'Descripción Discapacidad', ancho: 35 },
], scouts.map((s) => [
  ...identidad(s), edad(s), s.rama_actual, s.grupo_sanguineo, s.factor_sanguineo,
  s.grupo_sanguineo && s.factor_sanguineo ? `${s.grupo_sanguineo}${s.factor_sanguineo}` : '',
  s.seguro_medico, s.tipo_discapacidad, s.carnet_conadis, s.descripcion_discapacidad,
]), { color: C.rojo });

const hojaScout: Hoja = (wb, scouts) => agregarHoja(wb, '7. Scout', [
  ...IDENTIDAD, { titulo: 'Estado', ancho: 10 }, { titulo: 'Rama Actual', ancho: 12 }, { titulo: 'Patrulla', ancho: 18 },
  { titulo: 'Cargo en Patrulla', ancho: 15 }, { titulo: 'Fecha Ingreso', tipo: 'fecha', ancho: 14 }, { titulo: 'Años Scout', tipo: 'entero', ancho: 12 },
], scouts.map((s) => {
  const anios = s.fecha_ingreso ? calculateAge(s.fecha_ingreso.slice(0, 10)) : 0;
  return [
    ...identidad(s), s.estado, s.rama_actual, s.patrulla || 'Sin patrulla', s.cargo_patrulla || 'MIEMBRO',
    aFecha(s.fecha_ingreso), anios > 0 ? anios : null,
  ];
}), { color: C.indigo });

// ============================================
// Generación
// ============================================

/** Hojas disponibles: la clave es la opción que elige el usuario en la pantalla. */
const HOJAS = {
  includeResumen: hojaResumen,
  includeDatosPersonales: hojaDatosPersonales,
  includeContacto: hojaContacto,
  includeFamiliar: hojaFamiliar,
  includeEducacion: hojaEducacion,
  includeReligion: hojaReligion,
  includeSalud: hojaSalud,
  includeScout: hojaScout,
} satisfies Record<string, Hoja>;

/** Genera y descarga el Excel de scouts; por defecto incluye todas las hojas. */
export async function generateScoutsExcel(
  scouts: ScoutExcelData[],
  options: Partial<Record<keyof typeof HOJAS, boolean>> = {},
): Promise<ExcelGenerationResult> {
  try {
    const wb = nuevoLibro();
    (Object.keys(HOJAS) as (keyof typeof HOJAS)[])
      .filter((clave) => options[clave] !== false)
      .forEach((clave) => HOJAS[clave](wb, scouts));
    const fileName = await descargarLibro(wb, `Scouts_GrupoLima12_${getFechaActual()}`);
    return { success: true, fileName };
  } catch (error) {
    console.error('Error generando Excel:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' };
  }
}
