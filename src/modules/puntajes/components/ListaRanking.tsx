/**
 * Lista ordenada de patrullas con su total. Los 3 primeros llevan medalla;
 * el puesto se anuncia también como texto para lectores de pantalla.
 * Los empates comparten puesto (y medalla): 1, 1, 3.
 */
import type { ReactNode } from 'react';
import { puestosConEmpate, type FilaRanking } from '../ranking';

const ESTILO_PODIO = ['bg-yellow-100 text-yellow-700', 'bg-gray-200 text-gray-700', 'bg-orange-100 text-orange-700'];
const MEDALLA = ['🥇', '🥈', '🥉'];

interface Props {
  filas: FilaRanking[];
  /** Muestra solo los primeros N. */
  limite?: number;
  /** compacta: lista corta (resumen); completa: con medallas y juegos jugados. */
  variante?: 'compacta' | 'completa';
  /** Texto extra junto al nombre (p. ej. el grupo de una patrulla externa). */
  detalle?: (id: string) => ReactNode;
}

export function ListaRanking({ filas, limite, variante = 'completa', detalle }: Props) {
  const visibles = limite ? filas.slice(0, limite) : filas;
  const puestos = puestosConEmpate(filas);
  const completa = variante === 'completa';

  return (
    <ol className={completa ? 'space-y-4' : 'space-y-3'}>
      {visibles.map((fila, i) => {
        const puesto = puestos[i];
        return (
        <li key={fila.id} className={`flex items-center ${completa ? 'gap-4 p-3 bg-muted/50 rounded-lg' : 'gap-3'}`}>
          <span
            className={`shrink-0 rounded-full flex items-center justify-center font-bold ${
              completa ? 'w-12 h-12 text-xl' : 'w-8 h-8'
            } ${ESTILO_PODIO[puesto - 1] ?? 'bg-muted text-muted-foreground'}`}
          >
            <span className="sr-only">Puesto {puesto}</span>
            <span aria-hidden="true">{completa && MEDALLA[puesto - 1] ? MEDALLA[puesto - 1] : puesto}</span>
          </span>
          <span className="flex-1 min-w-0">
            <span className={`block truncate ${completa ? 'font-semibold' : 'font-medium'}`}>
              {fila.nombre}
              {detalle?.(fila.id)}
            </span>
            {completa && (
              <span className="block text-xs text-muted-foreground">
                {fila.juegos} {fila.juegos === 1 ? 'juego jugado' : 'juegos jugados'}
              </span>
            )}
          </span>
          <span className={`font-bold ${completa ? 'text-2xl' : ''}`}>
            {fila.total}
            <span className={completa ? 'sr-only' : ''}> pts</span>
          </span>
        </li>
        );
      })}
    </ol>
  );
}
