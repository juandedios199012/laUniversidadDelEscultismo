/**
 * Catálogo de formas de puntuar (patrón estrategia).
 *
 * Cada forma describe cómo se presenta al usuario. Para agregar una nueva
 * (p. ej. por tiempo o duelo): sumarla a ModoPuntaje, declararla aquí y
 * darle su validación en reglas.ts y en la BD. Las pantallas que recorren
 * ESTRATEGIAS la muestran sin cambios.
 */
import type { ModoPuntaje } from './reglas';

export interface EstrategiaPuntaje {
  modo: ModoPuntaje;
  /** Nombre corto para elegirla. */
  titulo: string;
  /** Explicación al configurarla. */
  detalle: string;
  /** Título del diálogo donde se registra el resultado de un juego. */
  tituloRegistro: string;
  /** Instrucción breve al registrar. */
  ayudaRegistro: string;
}

export const ESTRATEGIAS: Record<ModoPuntaje, EstrategiaPuntaje> = {
  MANUAL: {
    modo: 'MANUAL',
    titulo: 'Manual',
    detalle: 'Se escriben los puntos de cada patrulla en cada juego',
    tituloRegistro: 'Puntajes del juego',
    ayudaRegistro: 'Escribe los puntos de las patrullas que jugaron. Vacío = no jugó (distinto de 0).',
  },
  POR_PUESTO: {
    modo: 'POR_PUESTO',
    titulo: 'Por puesto',
    detalle: 'Se marca el puesto de cada patrulla; cada puesto da los puntos configurados',
    tituloRegistro: 'Puestos del juego',
    ayudaRegistro: 'Marca el puesto de las patrullas que compitieron. Sin puesto = 0 puntos.',
  },
};

export const LISTA_ESTRATEGIAS: EstrategiaPuntaje[] = Object.values(ESTRATEGIAS);
