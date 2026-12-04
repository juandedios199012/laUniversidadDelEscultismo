/**
 * Carga perezosa de pdf.js con su worker (una sola configuración para toda
 * la app). Se importa bajo demanda: no pesa en el bundle inicial.
 */
let cargando: Promise<typeof import('pdfjs-dist')> | null = null;

export function cargarPdfjs(): Promise<typeof import('pdfjs-dist')> {
  cargando ??= (async () => {
    const pdfjs = await import('pdfjs-dist');
    const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    return pdfjs;
  })().catch((err) => {
    cargando = null; // permite reintentar si falló la red
    throw err;
  });
  return cargando;
}
