/**
 * Ranking por sub campo (pestaña Puntajes).
 * Muestra el total de cada sub campo y, al elegir uno, el ranking de
 * patrullas dentro de él. La BD deduce el sub campo de cada puntaje:
 *  - por juegos:    puntos obtenidos en los juegos de ese sub campo;
 *  - por patrullas: puntos de las patrullas asignadas a ese sub campo.
 */
import React, { useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SubcamposService, type ModoSubcampos, type RankingSubcampo } from '@/services/subcamposService';
import { puestosConEmpate } from '@/modules/puntajes';

interface Props {
  actividadId: string;
  modo: ModoSubcampos;
  /**
   * Referencias estables que cambian cuando se registran puntajes o se
   * reasignan juegos; al cambiar, el ranking se recarga.
   */
  puntajes: unknown;
  asignaciones: unknown;
}

const RankingSubcampos: React.FC<Props> = ({ actividadId, modo, puntajes, asignaciones }) => {
  const [data, setData] = useState<RankingSubcampo[]>([]);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    SubcamposService.ranking(actividadId)
      .then((r) => {
        setData(r);
        setError(null);
        setSeleccionado((s) => (s && r.some((x) => x.subcampo_id === s) ? s : r[0]?.subcampo_id ?? null));
      })
      .catch((e: Error) => setError(e.message));
  }, [actividadId, modo, puntajes, asignaciones]);

  if (data.length === 0 && !error) return null;

  const actual = data.find((d) => d.subcampo_id === seleccionado);
  // Empates comparten puesto, igual que el ranking general
  const puestos = actual ? puestosConEmpate(actual.ranking.map((p) => ({ total: Number(p.puntaje) }))) : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Flag className="h-5 w-5 text-blue-600" />
          Ranking por sub campo
        </CardTitle>
        <CardDescription>
          {modo === 'JUEGOS'
            ? 'Puntos obtenidos por cada patrulla en los juegos de cada sub campo.'
            : 'Puntos de las patrullas asignadas a cada sub campo.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p className="text-sm text-red-600">{error}</p>}

        {/* Un chip por sub campo, con su total */}
        <div role="tablist" aria-label="Sub campos" className="flex flex-wrap gap-2">
          {data.map((sc) => {
            const activo = sc.subcampo_id === seleccionado;
            return (
              <button
                key={sc.subcampo_id}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setSeleccionado(sc.subcampo_id)}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                  activo ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted'
                }`}
              >
                {sc.subcampo_icono} {sc.subcampo_nombre} · <strong>{Number(sc.puntaje_total)}</strong> pts
              </button>
            );
          })}
        </div>

        {actual && (
          actual.ranking.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {modo === 'JUEGOS' ? 'Aún no hay patrullas en la actividad.' : 'Este sub campo no tiene patrullas asignadas.'}
            </p>
          ) : (
            <ol className="space-y-2">
              {actual.ranking.map((p, i) => (
                <li key={p.patrulla_id} className="flex items-center gap-3 rounded-lg bg-muted/50 p-2">
                  <span className="w-8 h-8 rounded-full bg-background flex items-center justify-center font-bold text-sm">
                    {puestos[i]}
                  </span>
                  <span className="text-lg">{p.patrulla_icono}</span>
                  <span className="flex-1 min-w-0 truncate">
                    <span className="font-medium">{p.patrulla_nombre}</span>
                    {p.grupo_nombre && <span className="text-muted-foreground"> · {p.grupo_nombre}</span>}
                  </span>
                  <span className="font-bold">{Number(p.puntaje)} pts</span>
                </li>
              ))}
            </ol>
          )
        )}
        {modo === 'JUEGOS' && actual && actual.cantidad_juegos === 0 && (
          <p className="text-xs text-amber-600">
            Este sub campo no tiene juegos asignados. Asígnalos en la pestaña Programa.
          </p>
        )}
      </CardContent>
    </Card>
  );
};

export default RankingSubcampos;
