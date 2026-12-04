/**
 * Convierte una tabla pegada o un PDF en integrantes de una patrulla externa.
 *
 * Dos formas de reconocer las columnas:
 *  1. Por ENCABEZADOS ("N°", "Nombres", "DNI", "Número de Contacto"…): exacto.
 *     Se usa con texto separado por tabuladores (Excel, Sheets, Word) y con
 *     el PDF subido (columnas por posición).
 *  2. Por DEDUCCIÓN, cuando el texto viene de copiar un PDF y perdió las
 *     columnas: DNI = 8 a 12 dígitos; edad = 1 a 2 dígitos después del DNI;
 *     teléfono = números al final; antes del DNI, nombres y apellidos.
 * El correlativo (N°, #) se descarta siempre.
 *
 * Solo arma los valores: la validación es la del formulario (zod), así la
 * vista previa y el guardado usan las mismas reglas (DRY).
 */
import type { PatrullaExternaInput } from '@/schemas/participanteExternoSchema';
import {
  alinearAEncabezado,
  leerTablaPdf,
  leerTextoTabla,
  type CeldaUbicada,
  type FilaUbicada,
} from '@/utils/tablaImportada';

export type IntegranteInput = PatrullaExternaInput['integrantes'][number];
export type CampoIntegrante = Exclude<keyof IntegranteInput, 'id'>;
type Columna = CampoIntegrante | 'correlativo' | 'nombre_completo' | null;

export interface ResultadoImportacion {
  integrantes: IntegranteInput[];
  /** Cómo se reconocieron las columnas. */
  metodo: 'encabezados' | 'deduccion';
  /** Líneas que no parecían un integrante (títulos, pies de página…). */
  descartadas: number;
}

export const integranteVacio = (): IntegranteInput => ({
  nombres: '',
  apellidos: '',
  dni: '',
  edad: '',
  codigo_asociado: '',
  contacto_emergencia: '',
  contacto_telefono: '',
});

/** ¿La fila del formulario está sin datos? */
export const esIntegranteVacio = (it: IntegranteInput): boolean =>
  !it.id && Object.entries(it).every(([k, v]) => k === 'id' || String(v ?? '').trim() === '');

// ---------------------------------------------------------------------------
// Reconocimiento de valores
// ---------------------------------------------------------------------------
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const colapsar = (s: string) => s.replace(/\s+/g, ' ').trim();

const esDni = (s: string) => /^\d{8,12}$/.test(s.replace(/[\s.-]/g, ''));
const esCorrelativo = (s: string) => /^\d{1,3}[.)°º-]?$/.test(s.trim());
const EDAD = /^(\d{1,2})(\s*a[ñn]os?)?$/i;
const esTelefono = (s: string) =>
  /^\+\d{1,3}$/.test(s.trim()) || (/^\+?[\d\s().-]+$/.test(s.trim()) && s.replace(/\D/g, '').length >= 3);
const esCodigo = (s: string) => /^[A-Za-z0-9-]{3,20}$/.test(s) && /\d/.test(s);

/** Limpia el valor según el campo (lo demás lo normaliza el schema). */
function limpiar(campo: CampoIntegrante, valor: string): string {
  const v = colapsar(valor);
  switch (campo) {
    case 'dni':
      return v.replace(/[\s.-]/g, '');
    case 'edad':
      return v.match(/\d{1,3}/)?.[0] ?? v;
    case 'codigo_asociado':
      return v.toUpperCase();
    default:
      return v;
  }
}

/**
 * "Pérez López, Juan Carlos" → apellidos / nombres.
 * Sin coma: en Perú suelen ser 2 apellidos; se toman 2 palabras como
 * apellidos (al inicio o al final según el orden del documento).
 */
export function separarNombreCompleto(texto: string, apellidosPrimero: boolean) {
  const t = colapsar(texto);
  if (t.includes(',')) {
    const [apellidos, ...resto] = t.split(',');
    return { apellidos: colapsar(apellidos), nombres: colapsar(resto.join(' ')) };
  }
  const palabras = t.split(' ').filter(Boolean);
  if (palabras.length <= 1) return { nombres: t, apellidos: '' };
  const n = Math.min(2, palabras.length - 1);
  return apellidosPrimero
    ? { apellidos: palabras.slice(0, n).join(' '), nombres: palabras.slice(n).join(' ') }
    : { nombres: palabras.slice(0, -n).join(' '), apellidos: palabras.slice(-n).join(' ') };
}

// ---------------------------------------------------------------------------
// 1) Por encabezados
// ---------------------------------------------------------------------------
export function columnaDeEncabezado(texto: string): Columna {
  const t = colapsar(sinTildes(texto).replace(/[*:]/g, ' '));
  if (/^(#|n|n[°º.o]|nro\.?|num\.?|item|correlativo|orden)$/.test(t)) return 'correlativo';
  if (/apellido/.test(t) && /nombre/.test(t)) return 'nombre_completo';
  if (/\bdni\b|documento|\bdoc\b|pasaporte|carne/.test(t)) return 'dni';
  if (/telef|celular|\bcel\b|movil|\btelf|whatsapp|numero/.test(t)) return 'contacto_telefono';
  if (/contacto|emergencia|apoderad|tutor|padre|madre/.test(t)) return 'contacto_emergencia';
  if (/apellido/.test(t)) return 'apellidos';
  if (/nombre/.test(t)) return 'nombres';
  if (/\bedad\b|anos/.test(t)) return 'edad';
  if (/codigo|asociad|\bcod\b/.test(t)) return 'codigo_asociado';
  return null;
}

/** Una fila es encabezado si nombra al menos 3 columnas conocidas distintas. */
function esEncabezado(celdas: string[]): boolean {
  const conocidas = new Set(celdas.map(columnaDeEncabezado).filter((c) => c && c !== 'correlativo'));
  return conocidas.size >= 3;
}

/** En un encabezado escrito como texto corrido, ¿van primero los apellidos? */
function apellidosAntesQueNombres(texto: string): boolean {
  const t = sinTildes(texto);
  const a = t.indexOf('apellido');
  const n = t.indexOf('nombre');
  return a >= 0 && (n < 0 || a < n);
}

function porEncabezados(encabezado: string[], filas: string[][]): ResultadoImportacion {
  const columnas = encabezado.map(columnaDeEncabezado);
  const apellidosPrimero = apellidosAntesQueNombres(encabezado.join(' '));
  const integrantes: IntegranteInput[] = [];
  let descartadas = 0;

  for (const fila of filas) {
    if (esEncabezado(fila)) continue; // encabezado repetido (otra página)
    const it = integranteVacio();
    columnas.forEach((col, i) => {
      const valor = colapsar(fila[i] ?? '');
      if (!valor || !col || col === 'correlativo') return;
      if (col === 'nombre_completo') Object.assign(it, separarNombreCompleto(valor, apellidosPrimero));
      else it[col] = limpiar(col, valor);
    });
    if (!it.dni && !it.nombres && !it.apellidos) descartadas++;
    else integrantes.push(it);
  }
  return { integrantes, metodo: 'encabezados', descartadas };
}

// ---------------------------------------------------------------------------
// 2) Por deducción (texto copiado de un PDF, sin columnas)
// ---------------------------------------------------------------------------
/**
 * Asigna campos a las piezas de UN integrante usando anclas.
 * sonCeldas: cada pieza es una celda completa (si no, son palabras sueltas).
 */
export function asignarPorAnclas(
  piezasOriginales: string[],
  sonCeldas: boolean,
  apellidosPrimero: boolean,
): IntegranteInput | null {
  const p = piezasOriginales.map(colapsar).filter(Boolean);
  if (p.length && esCorrelativo(p[0]) && !esDni(p[0])) p.shift();

  const iDni = p.findIndex(esDni);
  if (iDni < 0) return null;
  const antes = p.slice(0, iDni);
  const despues = p.slice(iDni + 1);
  const it = integranteVacio();
  it.dni = limpiar('dni', p[iDni]);

  // Edad: justo después del DNI ("14", "14 años")
  const edad = despues[0]?.match(EDAD);
  if (edad) {
    despues.shift();
    it.edad = edad[1];
    if (!sonCeldas && /^a[ñn]os?$/i.test(despues[0] ?? '')) despues.shift();
  }

  // Teléfono: números al final ("987 654 321" puede llegar en 3 palabras)
  const tel: string[] = [];
  while (despues.length && esTelefono(despues[despues.length - 1]!)) {
    const candidato = [despues[despues.length - 1]!, ...tel].join(' ');
    if (candidato.replace(/\D/g, '').length > 15) break;
    tel.unshift(despues.pop()!);
    if (sonCeldas) break;
  }
  it.contacto_telefono = tel.join(' ');

  // Código asociado (opcional): letras/números con al menos un dígito
  if (despues.length > 1 && esCodigo(despues[0])) it.codigo_asociado = limpiar('codigo_asociado', despues.shift()!);
  it.contacto_emergencia = colapsar(despues.join(' '));

  if (sonCeldas && antes.length >= 2) {
    const [primero, ...resto] = antes;
    Object.assign(
      it,
      apellidosPrimero
        ? { apellidos: primero, nombres: resto.join(' ') }
        : { nombres: primero, apellidos: resto.join(' ') },
    );
  } else {
    Object.assign(it, separarNombreCompleto(antes.join(' '), apellidosPrimero));
  }
  return it;
}

function porDeduccion(filas: string[][], apellidosPrimero: boolean): ResultadoImportacion {
  const registros: { piezas: string[]; sonCeldas: boolean }[] = [];
  let descartadas = 0;
  let actual: string[] = [];
  const cerrar = () => {
    if (actual.length) registros.push({ piezas: actual, sonCeldas: true });
    actual = [];
  };
  const tieneDni = () => actual.some(esDni);
  // El correlativo esperado (1, 2, 3…): así una edad "14" no se confunde con él
  const siguiente = () => registros.length + (tieneDni() ? 2 : 1);
  const tieneTelefono = () => {
    const i = actual.findIndex(esDni);
    return i >= 0 && actual.slice(i + 2).some((x) => esTelefono(x) && x.replace(/\D/g, '').length >= 7);
  };

  for (const fila of filas) {
    // Fila con varias celdas: ya es un integrante completo
    if (fila.length > 1) {
      cerrar();
      registros.push({ piezas: fila, sonCeldas: true });
      continue;
    }
    const linea = fila[0];
    const palabras = linea.split(' ');
    // Una línea con DNI y varias palabras: integrante completo en palabras
    if (palabras.length >= 4 && palabras.some(esDni)) {
      cerrar();
      registros.push({ piezas: palabras, sonCeldas: false });
      continue;
    }
    // Una celda por línea: un correlativo o un nombre tras el teléfono inicia otro
    // Justo después del DNI va la edad, no un correlativo
    const trasDni = actual.length > 0 && actual.findIndex(esDni) === actual.length - 1;
    const iniciaOtro = esCorrelativo(linea) && parseInt(linea, 10) === siguiente() && !trasDni;
    if (iniciaOtro) {
      if (tieneDni()) cerrar();
      else if (actual.length) {
        // Títulos y encabezados antes del primer integrante
        descartadas += actual.filter((l) => !columnaDeEncabezado(l)).length;
        actual = [];
      }
    } else if (tieneDni() && tieneTelefono() && /\p{L}/u.test(linea)) {
      cerrar();
    }
    actual.push(linea);
  }
  cerrar();

  const integrantes: IntegranteInput[] = [];
  for (const r of registros) {
    const it = asignarPorAnclas(r.piezas, r.sonCeldas, apellidosPrimero);
    if (it) integrantes.push(it);
    else descartadas++;
  }
  return { integrantes, metodo: 'deduccion', descartadas };
}

// ---------------------------------------------------------------------------
// Entradas públicas
// ---------------------------------------------------------------------------
/** Filas ya separadas en celdas (texto pegado). */
export function integrantesDesdeFilas(filas: string[][]): ResultadoImportacion {
  const iEnc = filas.findIndex((f) => f.length >= 3 && esEncabezado(f));
  if (iEnc >= 0) return porEncabezados(filas[iEnc], filas.slice(iEnc + 1));

  // Encabezado escrito como una sola línea ("N° Nombres Apellidos DNI…"):
  // solo informa el orden de nombres y apellidos
  const lineaEnc = filas.find((f) => f.length === 1 && esEncabezado(f[0].split(' ')));
  const apellidosPrimero = lineaEnc ? apellidosAntesQueNombres(lineaEnc[0]) : false;
  return porDeduccion(filas.filter((f) => f !== lineaEnc), apellidosPrimero);
}

export function integrantesDesdeTexto(texto: string): ResultadoImportacion {
  return integrantesDesdeFilas(leerTextoTabla(texto));
}

const distancia = (a: FilaUbicada, b: FilaUbicada) => (a.pagina === b.pagina ? Math.abs(a.y - b.y) : Infinity);
const textos = (f: FilaUbicada) => f.celdas.map((c) => c.texto);

/**
 * Encabezado que ocupa varias líneas ("Código" / "Asociado"): se unen las
 * líneas vecinas sin DNI y se juntan los textos que quedan uno sobre otro.
 */
function unirEncabezado(lineas: FilaUbicada[], i: number): { celdas: CeldaUbicada[]; usadas: Set<number> } {
  const usadas = new Set([i]);
  for (const paso of [-1, 1]) {
    for (let j = i + paso; j >= 0 && j < lineas.length; j += paso) {
      const cerca = distancia(lineas[j], lineas[j - paso]) <= lineas[j].alto * 1.6;
      if (!cerca || textos(lineas[j]).some(esDni)) break;
      usadas.add(j);
    }
  }
  const piezas = [...usadas].sort((a, b) => a - b).flatMap((k) => lineas[k].celdas.map((c) => ({ ...c })));
  piezas.sort((a, b) => a.x - b.x);
  const celdas: CeldaUbicada[] = [];
  for (const p of piezas) {
    const previa = celdas[celdas.length - 1];
    // Se solapan en horizontal = misma columna
    if (previa && p.x < previa.xFin && p.xFin > previa.x) {
      previa.texto = `${previa.texto} ${p.texto}`;
      previa.x = Math.min(previa.x, p.x);
      previa.xFin = Math.max(previa.xFin, p.xFin);
    } else {
      celdas.push(p);
    }
  }
  return { celdas, usadas };
}

/** PDF subido: columnas por posición, alineadas con el encabezado. */
export async function integrantesDesdePdf(archivo: File): Promise<ResultadoImportacion> {
  return integrantesDesdeLineasPdf(await leerTablaPdf(archivo));
}

/** Parte pura de integrantesDesdePdf (se puede probar sin pdf.js). */
export function integrantesDesdeLineasPdf(lineas: FilaUbicada[]): ResultadoImportacion {
  // Encabezado: una línea sin DNI que nombra alguna columna y que, junto con
  // sus vecinas (encabezados en 2 renglones), nombra al menos 3
  const iEnc = lineas.findIndex(
    (l, i) =>
      !textos(l).some(esDni) &&
      textos(l).some((t) => columnaDeEncabezado(t)) &&
      esEncabezado(unirEncabezado(lineas, i).celdas.map((c) => c.texto)),
  );
  if (iEnc < 0) return integrantesDesdeFilas(lineas.map(textos));

  const { celdas: encabezado, usadas } = unirEncabezado(lineas, iEnc);

  // Cada integrante tiene una línea con DNI en la columna DNI (ancla). Las
  // líneas sin DNI (texto partido en varios renglones) se encadenan al grupo
  // con el renglón más cercano; las lejanas (títulos, pies) se descartan.
  const iDni = encabezado.findIndex((c) => columnaDeEncabezado(c.texto) === 'dni');
  const esAncla = (l: FilaUbicada) =>
    iDni >= 0
      ? esDni(alinearAEncabezado(encabezado, l.celdas)[iDni])
      : textos(l).some((t) => t.split(' ').some(esDni));

  const anclas: { linea: FilaUbicada; extras: FilaUbicada[] }[] = [];
  const sueltas: FilaUbicada[] = [];
  lineas.forEach((l, k) => {
    if (k < iEnc || usadas.has(k)) return;
    if (esEncabezado(textos(l))) return; // encabezado repetido en otra página
    if (esAncla(l)) anclas.push({ linea: l, extras: [] });
    else sueltas.push(l);
  });

  // Se asignan de la más cercana a la más lejana, para que la cadena crezca
  const distanciaAGrupo = (g: (typeof anclas)[number], s: FilaUbicada) =>
    Math.min(...[g.linea, ...g.extras].map((m) => distancia(m, s)));
  let descartadas = 0;
  const pendientes = new Set(sueltas);
  while (pendientes.size) {
    let mejor: { s: FilaUbicada; g: (typeof anclas)[number]; d: number } | null = null;
    for (const s of pendientes) {
      for (const g of anclas) {
        const d = distanciaAGrupo(g, s);
        if (!mejor || d < mejor.d) mejor = { s, g, d };
      }
    }
    if (!mejor || mejor.d > mejor.s.alto * 2.2) {
      descartadas += pendientes.size;
      break;
    }
    mejor.g.extras.push(mejor.s);
    pendientes.delete(mejor.s);
  }

  const filas = anclas.map(({ linea, extras }) => {
    const ordenadas = [linea, ...extras].sort((a, b) => b.y - a.y); // de arriba hacia abajo
    const valores = encabezado.map(() => '');
    for (const l of ordenadas) {
      alinearAEncabezado(encabezado, l.celdas).forEach((v, i) => {
        if (v) valores[i] = valores[i] ? `${valores[i]} ${v}` : v;
      });
    }
    return valores;
  });

  const resultado = porEncabezados(textos({ ...lineas[iEnc], celdas: encabezado }), filas);
  return { ...resultado, descartadas: resultado.descartadas + descartadas };
}
