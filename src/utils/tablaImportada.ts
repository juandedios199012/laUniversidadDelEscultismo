/**
 * Lectura GENÉRICA de tablas pegadas o de un PDF, sin saber qué columnas
 * tienen (eso lo decide quien llama). Reutilizable por cualquier importación.
 *
 *  - Texto con tabuladores (Excel, Google Sheets, tablas de Word): exacto,
 *    conserva celdas vacías.
 *  - Texto con 2+ espacios entre columnas: se separa por esos huecos.
 *  - Texto con espacios simples (típico al copiar de un PDF): cada línea
 *    queda como UNA celda; quien llama deduce las columnas por su contenido.
 *  - Archivo PDF: se usa la POSICIÓN de cada texto para armar filas y
 *    columnas, y se alinea con la fila de encabezados (conserva vacíos).
 */
import { cargarPdfjs } from '@/lib/pdfjs';

/** Texto de una celda con su posición horizontal en el PDF. */
export interface CeldaUbicada {
  texto: string;
  x: number;
  xFin: number;
}

/** Una línea visual del PDF. */
export interface FilaUbicada {
  celdas: CeldaUbicada[];
  pagina: number;
  /** Posición vertical (crece hacia arriba, como en PDF). */
  y: number;
  /** Alto de la letra, para saber si dos líneas están pegadas. */
  alto: number;
}

/** Límites para no colgar el navegador con archivos enormes. */
export const LIMITES_IMPORTACION = { maxPaginas: 20, maxBytes: 10 * 1024 * 1024, maxFilas: 500 } as const;

export class ErrorImportacion extends Error {}

/** Separa un texto pegado en filas y celdas. */
export function leerTextoTabla(texto: string): string[][] {
  const lineas = texto
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .slice(0, LIMITES_IMPORTACION.maxFilas);

  if (lineas.some((l) => l.includes('\t'))) return lineas.map((l) => l.split('\t').map((c) => c.trim()));
  if (lineas.some((l) => / {2,}/.test(l.trim()))) return lineas.map((l) => l.trim().split(/ {2,}/));
  return lineas.map((l) => [l.trim().replace(/\s+/g, ' ')]);
}

/** Lee las líneas de texto de un PDF con la posición de cada celda. */
export async function leerTablaPdf(archivo: File): Promise<FilaUbicada[]> {
  if (archivo.size > LIMITES_IMPORTACION.maxBytes) {
    throw new ErrorImportacion('El PDF es muy grande (máximo 10 MB)');
  }
  const pdfjs = await cargarPdfjs();
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: await archivo.arrayBuffer() }).promise;
  } catch {
    throw new ErrorImportacion('No se pudo abrir el PDF (¿está dañado o protegido con contraseña?)');
  }

  try {
    const filas: FilaUbicada[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, LIMITES_IMPORTACION.maxPaginas); n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      filas.push(...lineasDesdeItems(items, n));
      if (filas.length >= LIMITES_IMPORTACION.maxFilas) break;
    }
    if (filas.length === 0) {
      throw new ErrorImportacion('El PDF no tiene texto seleccionable (parece una imagen escaneada)');
    }
    return filas;
  } finally {
    doc.destroy();
  }
}

/** Pieza de texto tal como la entrega pdf.js (getTextContent().items). */
interface ItemPdf {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

/**
 * Arma líneas y celdas a partir de las piezas de texto de UNA página.
 * Función pura (sin pdf.js) para poder probarla.
 */
export function lineasDesdeItems(items: readonly object[], pagina: number): FilaUbicada[] {
  const piezas = (items as ItemPdf[])
    .filter((i) => typeof i.str === 'string' && i.str.trim() !== '' && i.transform)
    .map((i) => ({
      texto: (i.str as string).trim(),
      x: i.transform![4],
      y: i.transform![5],
      ancho: i.width ?? 0,
      alto: Math.abs(i.transform![3]) || i.height || 8,
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  // Misma línea = misma altura (con tolerancia de media letra)
  const lineas: (typeof piezas)[] = [];
  for (const p of piezas) {
    const actual = lineas[lineas.length - 1];
    if (actual && Math.abs(actual[0].y - p.y) <= actual[0].alto * 0.5) actual.push(p);
    else lineas.push([p]);
  }

  return lineas.map((linea) => {
    linea.sort((a, b) => a.x - b.x);
    // Piezas casi pegadas son la misma celda; un hueco mayor separa celdas
    const celdas: CeldaUbicada[] = [];
    for (const p of linea) {
      const previa = celdas[celdas.length - 1];
      if (previa && p.x - previa.xFin < p.alto * 0.8) {
        previa.texto += (p.x - previa.xFin > p.alto * 0.15 ? ' ' : '') + p.texto;
        previa.xFin = Math.max(previa.xFin, p.x + p.ancho);
      } else {
        celdas.push({ texto: p.texto, x: p.x, xFin: p.x + p.ancho });
      }
    }
    return { celdas, pagina, y: linea[0].y, alto: linea[0].alto };
  });
}

/**
 * Ubica cada celda de una fila en la columna del encabezado que le queda
 * encima. Así una celda vacía en el PDF queda vacía (no corre las demás).
 */
export function alinearAEncabezado(encabezado: CeldaUbicada[], fila: CeldaUbicada[]): string[] {
  // Límite izquierdo de cada columna: a mitad del hueco con el encabezado anterior
  const inicio = encabezado.map((c, i) => (i === 0 ? -Infinity : (encabezado[i - 1].xFin + c.x) / 2));
  const resultado = encabezado.map(() => '');
  for (const celda of fila) {
    const centro = (celda.x + celda.xFin) / 2;
    let col = 0;
    for (let i = 0; i < inicio.length; i++) if (inicio[i] <= centro) col = i;
    resultado[col] = resultado[col] ? `${resultado[col]} ${celda.texto}` : celda.texto;
  }
  return resultado;
}
