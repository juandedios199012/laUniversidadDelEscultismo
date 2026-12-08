/**
 * Excel del sistema: una sola forma de armar hojas para todos los reportes.
 * Cada reporte solo define sus columnas y filas; el formato vive aquí.
 *
 * Lo que da cada hoja:
 *  - Encabezado con color, fijo al bajar, autofiltro y color de pestaña.
 *  - Bordes y filas alternadas (legible al imprimir).
 *  - Tipos reales: montos en S/, fechas de Excel y Sí/No; se pueden sumar,
 *    filtrar y usar en tablas dinámicas.
 *  - Fila TOTAL con SUBTOTAL (se recalcula al filtrar) en las columnas marcadas.
 *  - Aviso al pie (p. ej. "sin acceso") o texto de hoja vacía.
 *
 * Uso:
 *   const wb = nuevoLibro();
 *   agregarHoja(wb, 'Pagos', [{ titulo: 'Fecha', tipo: 'fecha' }, { titulo: 'Monto', tipo: 'moneda', total: true }], filas);
 *   await descargarLibro(wb, 'Pagos_2026');
 */

import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

// ============= TIPOS =============

export type TipoColumna = 'texto' | 'entero' | 'numero' | 'moneda' | 'fecha' | 'fechaHora' | 'siNo' | 'porcentaje';
export type ValorCelda = string | number | boolean | Date | null | undefined;

export interface ColumnaExcel {
  titulo: string;
  tipo?: TipoColumna;
  ancho?: number;
  /** Suma la columna en la fila TOTAL. */
  total?: boolean;
}

export interface OpcionesHoja {
  /** Color del encabezado y de la pestaña (ARGB). */
  color?: string;
  /** Nota al pie (p. ej. información sin acceso). */
  aviso?: string;
  /** Texto cuando no hay filas. */
  vacio?: string;
}

/** Fila de una hoja de campos: Sección | Campo | Valor. */
export interface CampoExcel {
  seccion?: string;
  campo: string;
  valor: ValorCelda;
  tipo?: TipoColumna;
  /** Resalta la fila (subtítulos o totales). */
  destacado?: boolean;
}

// ============= ESTILO =============

/** Paleta para distinguir hojas por tema. */
export const COLORES_EXCEL = {
  azul: 'FF0066CC',
  verde: 'FF4CAF50',
  celeste: 'FF2196F3',
  purpura: 'FF9C27B0',
  cian: 'FF00BCD4',
  naranja: 'FFFF9800',
  marron: 'FF795548',
  rojo: 'FFF44336',
  indigo: 'FF3F51B5',
  verdeOscuro: 'FF2E7D32',
  gris: 'FF607D8B',
} as const;

const BLANCO = 'FFFFFFFF';
const BORDE = 'FFE0E0E0';
const FILA_ALTERNA = 'FFFAFAFA';
const FILA_TOTAL = 'FFECF0F1';
const COLOR_AVISO = 'FFE67E22';
const COLOR_VACIO = 'FF7F8C8D';

const BORDES: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDE } },
  left: { style: 'thin', color: { argb: BORDE } },
  bottom: { style: 'thin', color: { argb: BORDE } },
  right: { style: 'thin', color: { argb: BORDE } },
};

const FORMATOS: Partial<Record<TipoColumna, string>> = {
  entero: '0',
  moneda: '"S/" #,##0.00',
  fecha: 'dd/mm/yyyy',
  fechaHora: 'dd/mm/yyyy hh:mm',
  porcentaje: '0%',
};

const ANCHOS: Record<TipoColumna, number> = {
  texto: 22, entero: 8, numero: 10, moneda: 13, fecha: 12, fechaHora: 16, siNo: 9, porcentaje: 9,
};

const relleno = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

// ============= CONVERSIONES =============

/** "2026-01-17" → fecha de Excel, sin desfase de zona horaria. */
export function aFecha(v?: string | null): Date | null {
  if (!v) return null;
  const solo = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return solo ? new Date(Date.UTC(+solo[1], +solo[2] - 1, +solo[3])) : aFechaHora(v);
}

/** Timestamp → la misma hora local que ve el usuario (Excel no guarda zona). */
export function aFechaHora(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()));
}

function convertir(valor: ValorCelda, tipo: TipoColumna): ExcelJS.CellValue {
  if (valor === null || valor === undefined || valor === '') return null;
  switch (tipo) {
    case 'siNo': return valor ? 'Sí' : 'No';
    case 'entero':
    case 'numero':
    case 'moneda':
    case 'porcentaje': {
      const x = Number(valor);
      return Number.isFinite(x) ? x : String(valor);
    }
    default: return valor as ExcelJS.CellValue;
  }
}

/** Nombre de hoja válido en Excel (máx. 31, sin : \ / ? * [ ]). */
const nombreHoja = (s: string) => s.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31);

// ============= LIBRO Y HOJAS =============

export function nuevoLibro(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Grupo Scout Lima 12';
  wb.created = new Date();
  return wb;
}

/** Descarga el libro; el nombre puede venir con o sin ".xlsx". */
export async function descargarLibro(wb: ExcelJS.Workbook, nombreArchivo: string): Promise<string> {
  const fileName = nombreArchivo.endsWith('.xlsx') ? nombreArchivo : `${nombreArchivo}.xlsx`;
  const buffer = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName);
  return fileName;
}

/** Hoja de tabla: una fila por registro, una columna por dato. */
export function agregarHoja(
  wb: ExcelJS.Workbook,
  nombre: string,
  columnas: ColumnaExcel[],
  filas: ValorCelda[][],
  opciones: OpcionesHoja = {},
): ExcelJS.Worksheet {
  const color = opciones.color ?? COLORES_EXCEL.azul;
  const ws = wb.addWorksheet(nombreHoja(nombre), {
    properties: { tabColor: { argb: color } },
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  ws.columns = columnas.map((c) => ({
    header: c.titulo,
    width: c.ancho ?? ANCHOS[c.tipo ?? 'texto'],
    style: FORMATOS[c.tipo ?? 'texto'] ? { numFmt: FORMATOS[c.tipo ?? 'texto'] } : {},
  }));

  const encabezado = ws.getRow(1);
  encabezado.height = 30;
  encabezado.eachCell((celda) => {
    celda.fill = relleno(color);
    celda.font = { bold: true, color: { argb: BLANCO } };
    celda.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    celda.border = BORDES;
  });

  filas.forEach((fila, i) => {
    const row = ws.addRow(columnas.map((c, j) => convertir(fila[j], c.tipo ?? 'texto')));
    for (let j = 1; j <= columnas.length; j++) {
      const celda = row.getCell(j);
      celda.border = BORDES;
      celda.alignment = { vertical: 'middle', wrapText: true };
      if (i % 2 === 1) celda.fill = relleno(FILA_ALTERNA);
    }
  });

  const ultimaFila = filas.length + 1;
  if (filas.length > 0) {
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: ultimaFila, column: columnas.length } };
    if (columnas.some((c) => c.total)) {
      const total = ws.addRow(columnas.map((c, i) => {
        if (i === 0 && !c.total) return 'TOTAL';
        if (!c.total) return null;
        const letra = ws.getColumn(i + 1).letter;
        return { formula: `SUBTOTAL(9,${letra}2:${letra}${ultimaFila})` };
      }));
      total.font = { bold: true };
      for (let j = 1; j <= columnas.length; j++) {
        total.getCell(j).fill = relleno(FILA_TOTAL);
        total.getCell(j).border = BORDES;
      }
    }
  } else if (!opciones.aviso) {
    ws.addRow([opciones.vacio ?? 'Sin registros']).font = { italic: true, color: { argb: COLOR_VACIO } };
  }

  if (opciones.aviso) {
    ws.addRow([]);
    ws.addRow([opciones.aviso]).font = { italic: true, color: { argb: COLOR_AVISO } };
  }
  return ws;
}

/**
 * Hoja de campos (Sección | Campo | Valor): resúmenes, KPIs y datos generales.
 * Cada valor conserva su propio tipo (monto, fecha, número…).
 */
export function agregarHojaCampos(
  wb: ExcelJS.Workbook,
  nombre: string,
  campos: CampoExcel[],
  opciones: OpcionesHoja = {},
): ExcelJS.Worksheet {
  const ws = agregarHoja(wb, nombre, [
    { titulo: 'Sección', ancho: 26 }, { titulo: 'Campo', ancho: 36 }, { titulo: 'Valor', ancho: 60 },
  ], campos.map((c) => [c.seccion, c.campo, convertir(c.valor, c.tipo ?? 'texto') as ValorCelda]), opciones);

  campos.forEach((c, i) => {
    const row = ws.getRow(i + 2);
    const valor = row.getCell(3);
    const formato = FORMATOS[c.tipo ?? 'texto'];
    if (formato) valor.numFmt = formato;
    valor.alignment = { wrapText: true, vertical: 'top', horizontal: 'left' };
    if (c.destacado) row.font = { bold: true };
  });

  return ws;
}

/** Cuenta por valor ("Sin dato" si está vacío), de mayor a menor: para resúmenes. */
export function contarPor<T>(lista: readonly T[], clave: (x: T) => string | null | undefined, sinDato = 'Sin dato'): [string, number][] {
  const conteo = new Map<string, number>();
  lista.forEach((x) => {
    const k = clave(x) || sinDato;
    conteo.set(k, (conteo.get(k) ?? 0) + 1);
  });
  return [...conteo.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
