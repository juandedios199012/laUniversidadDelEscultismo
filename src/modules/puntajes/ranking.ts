/**
 * Ranking a partir de los resultados registrados (una fila por patrulla y
 * juego). Una patrulla sin filas no jugó: no aparece con 0.
 */

export interface ResultadoRegistrado {
  patrulla_actividad_id: string;
  patrulla_nombre: string;
  puntaje: number;
}

export interface FilaRanking {
  id: string;
  nombre: string;
  total: number;
  /** Juegos en los que la patrulla tiene resultado. */
  juegos: number;
}

/** Suma los puntos por patrulla y ordena de mayor a menor (empates por nombre). */
export function agruparRanking(resultados: readonly ResultadoRegistrado[]): FilaRanking[] {
  const porPatrulla = new Map<string, FilaRanking>();
  for (const r of resultados) {
    const fila = porPatrulla.get(r.patrulla_actividad_id)
      ?? { id: r.patrulla_actividad_id, nombre: r.patrulla_nombre, total: 0, juegos: 0 };
    fila.total += Number(r.puntaje) || 0;
    fila.juegos += 1;
    porPatrulla.set(r.patrulla_actividad_id, fila);
  }
  return [...porPatrulla.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
}

/**
 * Puesto de cada fila de un ranking ya ordenado de mayor a menor: gana quien
 * tiene más puntos y los empates comparten puesto; el siguiente salta los
 * puestos ocupados (100, 100, 80 → 1, 1, 3).
 */
export function puestosConEmpate(filas: readonly { total: number }[]): number[] {
  const puestos: number[] = [];
  filas.forEach((f, i) => {
    puestos.push(i > 0 && f.total === filas[i - 1].total ? puestos[i - 1] : i + 1);
  });
  return puestos;
}
