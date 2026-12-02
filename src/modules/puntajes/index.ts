/**
 * Módulo de puntajes: núcleo compartido por Aire Libre, Programa Semanal y
 * la app móvil.
 *
 *  - reglas.ts       reglas puras (validación, puestos, rangos)
 *  - estrategias.ts  catálogo de formas de puntuar (patrón estrategia)
 *  - ranking.ts      ranking a partir de los resultados registrados
 *  - components/     piezas de UI sin conocimiento del módulo que las usa
 *
 * Lo propio de cada módulo (sub campos, bloques del programa, ramas) NO va
 * aquí: se queda en su módulo y usa este núcleo.
 */
export * from './reglas';
export * from './estrategias';
export * from './ranking';
export { SelectorPuesto } from './components/SelectorPuesto';
export { ListaRanking } from './components/ListaRanking';
