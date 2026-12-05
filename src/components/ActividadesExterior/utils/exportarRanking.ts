/**
 * Exporta el ranking de patrullas de una actividad al aire libre:
 *  - PDF para enviar o imprimir (podio, ranking general y por sub campo);
 *  - Excel para revisar los números (ranking, matriz patrulla × juego, historial).
 *
 * Gana quien tiene más puntos; los empates comparten puesto (puestosConEmpate).
 * Una celda vacía en la matriz significa "no jugó", que es distinto de 0.
 * Se carga bajo demanda (import dinámico) para no sumar jsPDF/ExcelJS al
 * bundle inicial de la pestaña.
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { agruparRanking, puestosConEmpate, type FilaRanking } from '@/modules/puntajes';
import type { PuntajeActividad } from '@/services/actividadesExteriorService';
import type { RankingSubcampo } from '@/services/subcamposService';
import { formatFechaLocal } from '@/utils/dateUtils';

/** Grupo de las patrullas propias en documentos que salen del sistema. */
const GRUPO_ANFITRION = 'Grupo Scout Lima 12';
const SIN_JUEGO = '__sin_juego__';
const AZUL: [number, number, number] = [59, 130, 246];

export interface DatosExportRanking {
  actividad: { nombre: string; fecha_inicio: string; fecha_fin: string; ubicacion?: string };
  puntajes: PuntajeActividad[];
  /** Juegos del programa en su orden (para las columnas de la matriz). */
  juegos: { id: string; nombre: string }[];
  /** Grupo de cada patrulla externa (las demás son del grupo anfitrión). */
  grupoDePatrulla: Map<string, string>;
  /** Ranking por sub campo; vacío si la actividad no usa sub campos. */
  subcampos: RankingSubcampo[];
}

interface FilaConPuesto extends FilaRanking {
  puesto: number;
  grupo: string;
}

function rankingConPuestos(d: DatosExportRanking): FilaConPuesto[] {
  const filas = agruparRanking(d.puntajes);
  const puestos = puestosConEmpate(filas);
  return filas.map((f, i) => ({
    ...f,
    puesto: puestos[i],
    grupo: d.grupoDePatrulla.get(f.id) ?? GRUPO_ANFITRION,
  }));
}

const fechas = (a: DatosExportRanking['actividad']) =>
  a.fecha_fin && a.fecha_fin !== a.fecha_inicio
    ? `${formatFechaLocal(a.fecha_inicio)} al ${formatFechaLocal(a.fecha_fin)}`
    : formatFechaLocal(a.fecha_inicio);

const nombreArchivo = (nombre: string, ext: string) =>
  `Ranking_${nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '_')}.${ext}`;

const ordinal = (n: number) => `${n}.º`;

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

export function exportarRankingPDF(d: DatosExportRanking): void {
  const ranking = rankingConPuestos(d);
  const doc = new jsPDF();
  const ancho = doc.internal.pageSize.getWidth();

  doc.setFontSize(18);
  doc.text('Ranking de Patrullas', ancho / 2, 18, { align: 'center' });
  doc.setFontSize(12);
  doc.text(d.actividad.nombre, ancho / 2, 26, { align: 'center' });
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(
    [fechas(d.actividad), d.actividad.ubicacion].filter(Boolean).join('  ·  '),
    ancho / 2, 32, { align: 'center' },
  );
  doc.setTextColor(0);

  // Podio: puestos 1 a 3 (con empates puede haber más de una patrulla por puesto)
  let y = 42;
  const podio = ranking.filter((f) => f.puesto <= 3);
  if (podio.length > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Ganadores', 14, y);
    doc.setFont('helvetica', 'normal');
    y += 2;
    autoTable(doc, {
      startY: y,
      head: [['Puesto', 'Patrulla', 'Grupo', 'Puntos']],
      body: podio.map((f) => [ordinal(f.puesto), f.nombre, f.grupo, String(f.total)]),
      headStyles: { fillColor: [234, 179, 8], textColor: 0 },
      styles: { fontSize: 11, fontStyle: 'bold' },
      columnStyles: { 0: { halign: 'center', cellWidth: 20 }, 3: { halign: 'right', cellWidth: 22 } },
    });
    y = lastY(doc) + 10;
  }

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Ranking general', 14, y);
  doc.setFont('helvetica', 'normal');
  autoTable(doc, {
    startY: y + 2,
    head: [['Puesto', 'Patrulla', 'Grupo', 'Juegos', 'Puntos']],
    body: ranking.map((f) => [ordinal(f.puesto), f.nombre, f.grupo, String(f.juegos), String(f.total)]),
    headStyles: { fillColor: AZUL },
    styles: { fontSize: 9 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 20 },
      3: { halign: 'center', cellWidth: 20 },
      4: { halign: 'right', cellWidth: 22 },
    },
  });
  y = lastY(doc) + 10;

  for (const sc of d.subcampos) {
    if (sc.ranking.length === 0) continue;
    const puestos = puestosConEmpate(sc.ranking.map((p) => ({ total: Number(p.puntaje) })));
    if (y > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      y = 18;
    }
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`Sub campo: ${sc.subcampo_nombre} (${Number(sc.puntaje_total)} pts)`, 14, y);
    doc.setFont('helvetica', 'normal');
    autoTable(doc, {
      startY: y + 2,
      head: [['Puesto', 'Patrulla', 'Grupo', 'Puntos']],
      body: sc.ranking.map((p, i) => [
        ordinal(puestos[i]), p.patrulla_nombre, p.grupo_nombre || GRUPO_ANFITRION, String(Number(p.puntaje)),
      ]),
      headStyles: { fillColor: [100, 116, 139] },
      styles: { fontSize: 9 },
      columnStyles: { 0: { halign: 'center', cellWidth: 20 }, 3: { halign: 'right', cellWidth: 22 } },
    });
    y = lastY(doc) + 10;
  }

  // Pie en cada página
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `${GRUPO_ANFITRION}  ·  Generado el ${new Date().toLocaleDateString('es-PE')}  ·  Página ${p} de ${paginas}`,
      ancho / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' },
    );
  }

  doc.save(nombreArchivo(d.actividad.nombre, 'pdf'));
}

/** Y donde terminó la última tabla de autoTable. */
const lastY = (doc: jsPDF) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

function estilizarCabecera(hoja: ExcelJS.Worksheet, fila: number) {
  const r = hoja.getRow(fila);
  r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B82F6' } };
}

export async function exportarRankingExcel(d: DatosExportRanking): Promise<void> {
  const ranking = rankingConPuestos(d);
  const wb = new ExcelJS.Workbook();

  // Hoja 1: ranking general
  const hRanking = wb.addWorksheet('Ranking');
  hRanking.addRow([`Ranking de Patrullas — ${d.actividad.nombre}`]).font = { bold: true, size: 14 };
  hRanking.addRow([[fechas(d.actividad), d.actividad.ubicacion].filter(Boolean).join(' · ')]);
  hRanking.addRow([]);
  hRanking.addRow(['Puesto', 'Patrulla', 'Grupo', 'Juegos jugados', 'Puntos']);
  estilizarCabecera(hRanking, 4);
  ranking.forEach((f) => {
    const r = hRanking.addRow([f.puesto, f.nombre, f.grupo, f.juegos, f.total]);
    if (f.puesto <= 3) r.font = { bold: true };
  });
  hRanking.columns = [{ width: 10 }, { width: 28 }, { width: 34 }, { width: 16 }, { width: 12 }];

  // Hoja 2: matriz patrulla × juego (vacío = no jugó)
  const usados = new Set(d.puntajes.map((p) => p.bloque_id ?? SIN_JUEGO));
  const columnas = d.juegos.filter((j) => usados.has(j.id));
  const conocidos = new Set(columnas.map((j) => j.id));
  // Juegos con puntaje que ya no están en el programa, y puntajes sin juego
  d.puntajes.forEach((p) => {
    const id = p.bloque_id ?? SIN_JUEGO;
    if (!conocidos.has(id)) {
      conocidos.add(id);
      columnas.push({ id, nombre: id === SIN_JUEGO ? 'Sin juego' : p.bloque_nombre ?? 'Juego' });
    }
  });
  const celda = new Map<string, number>();
  d.puntajes.forEach((p) => {
    const k = `${p.patrulla_actividad_id}|${p.bloque_id ?? SIN_JUEGO}`;
    celda.set(k, (celda.get(k) ?? 0) + (Number(p.puntaje) || 0));
  });

  const hMatriz = wb.addWorksheet('Por juego');
  hMatriz.addRow(['Puesto', 'Patrulla', 'Grupo', ...columnas.map((j) => j.nombre), 'Total']);
  estilizarCabecera(hMatriz, 1);
  ranking.forEach((f) => {
    hMatriz.addRow([
      f.puesto, f.nombre, f.grupo,
      ...columnas.map((j) => celda.get(`${f.id}|${j.id}`) ?? null),
      f.total,
    ]);
  });
  hMatriz.columns = [{ width: 10 }, { width: 28 }, { width: 34 }, ...columnas.map(() => ({ width: 16 })), { width: 12 }];
  hMatriz.addRow([]);
  hMatriz.addRow(['Celda vacía = la patrulla no jugó ese juego (distinto de 0).']).font = { italic: true };

  // Hoja 3: ranking por sub campo
  if (d.subcampos.some((sc) => sc.ranking.length > 0)) {
    const hSub = wb.addWorksheet('Por sub campo');
    hSub.addRow(['Sub campo', 'Puesto', 'Patrulla', 'Grupo', 'Puntos']);
    estilizarCabecera(hSub, 1);
    d.subcampos.forEach((sc) => {
      const puestos = puestosConEmpate(sc.ranking.map((p) => ({ total: Number(p.puntaje) })));
      sc.ranking.forEach((p, i) =>
        hSub.addRow([sc.subcampo_nombre, puestos[i], p.patrulla_nombre, p.grupo_nombre || GRUPO_ANFITRION, Number(p.puntaje)]));
    });
    hSub.columns = [{ width: 22 }, { width: 10 }, { width: 28 }, { width: 34 }, { width: 12 }];
  }

  // Hoja 4: historial de resultados
  const hHist = wb.addWorksheet('Historial');
  hHist.addRow(['Juego', 'Patrulla', 'Grupo', 'Puntos', 'Observaciones']);
  estilizarCabecera(hHist, 1);
  d.puntajes.forEach((p) =>
    hHist.addRow([
      p.bloque_nombre ?? 'Sin juego',
      p.patrulla_nombre,
      d.grupoDePatrulla.get(p.patrulla_actividad_id) ?? GRUPO_ANFITRION,
      Number(p.puntaje),
      p.observaciones ?? '',
    ]));
  hHist.columns = [{ width: 28 }, { width: 28 }, { width: 34 }, { width: 10 }, { width: 40 }];

  const buffer = await wb.xlsx.writeBuffer();
  saveAs(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    nombreArchivo(d.actividad.nombre, 'xlsx'),
  );
}
