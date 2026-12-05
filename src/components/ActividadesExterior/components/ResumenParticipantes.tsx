/**
 * Resumen consolidado de la pestaña Participantes: scouts del grupo + externos.
 * Solo lectura; usa los datos que ActividadDetalle ya tiene cargados.
 * El detalle (por patrulla, exportación) sigue en la pestaña Reportes.
 */
import React, { useMemo } from 'react';
import { Users, Flag, Tent, UserX } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { PatrullaActividad } from '@/services/actividadesExteriorService';
import type { ListadoExternos } from '@/services/participantesExternosService';

interface ResumenParticipantesProps {
  /** Scouts del grupo inscritos (solo interesa su patrulla). */
  scouts: { patrulla_actividad_id?: string | null }[];
  /** Todas las patrullas de la actividad: propias y externas. */
  patrullas: PatrullaActividad[];
  externos: ListadoExternos;
  cargandoExternos: boolean;
}

interface Cifra {
  titulo: string;
  valor: number | string;
  detalle: string;
  icono: React.ReactNode;
  alerta?: boolean;
}

const ResumenParticipantes: React.FC<ResumenParticipantesProps> = ({
  scouts,
  patrullas,
  externos,
  cargandoExternos,
}) => {
  const cifras = useMemo<Cifra[]>(() => {
    const idsExternas = new Set(externos.patrullas.map((p) => p.id));
    const propias = patrullas.filter((p) => !idsExternas.has(p.id)).length;
    const externas = externos.patrullas.length;
    const gruposExternos = new Set(externos.patrullas.map((p) => p.grupo_scout_id)).size;
    // Nuestro grupo cuenta si tiene scouts inscritos o patrullas propias
    const grupoPropio = scouts.length > 0 || propias > 0 ? 1 : 0;

    const sinPatrullaScouts = scouts.filter((s) => !s.patrulla_actividad_id).length;
    const sinPatrullaExternos = externos.participantes.filter((p) => !p.patrulla_actividad_id).length;
    const ext = (n: number) => (cargandoExternos ? '…' : n);

    return [
      {
        titulo: 'Participantes',
        valor: cargandoExternos ? '…' : scouts.length + externos.participantes.length,
        detalle: `${scouts.length} scouts · ${ext(externos.participantes.length)} externos`,
        icono: <Users className="h-4 w-4" />,
      },
      {
        titulo: 'Grupos',
        valor: cargandoExternos ? '…' : grupoPropio + gruposExternos,
        detalle: `${grupoPropio ? 'Nuestro grupo' : 'Sin nuestro grupo'} · ${ext(gruposExternos)} externos`,
        icono: <Tent className="h-4 w-4" />,
      },
      {
        titulo: 'Patrullas',
        valor: cargandoExternos ? '…' : propias + externas,
        detalle: `${propias} propias · ${ext(externas)} externas`,
        icono: <Flag className="h-4 w-4" />,
      },
      {
        titulo: 'Sin patrulla',
        valor: cargandoExternos ? '…' : sinPatrullaScouts + sinPatrullaExternos,
        detalle: `${sinPatrullaScouts} scouts · ${ext(sinPatrullaExternos)} externos`,
        icono: <UserX className="h-4 w-4" />,
        alerta: !cargandoExternos && sinPatrullaScouts + sinPatrullaExternos > 0,
      },
    ];
  }, [scouts, patrullas, externos, cargandoExternos]);

  return (
    <section aria-label="Resumen de participantes" className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
      {cifras.map((c) => (
        <Card key={c.titulo} className={c.alerta ? 'border-amber-300 bg-amber-50/50' : undefined}>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {c.icono}
              {c.titulo}
            </div>
            <div className={`text-2xl font-bold tabular-nums ${c.alerta ? 'text-amber-700' : ''}`}>{c.valor}</div>
            <div className="text-xs text-muted-foreground">{c.detalle}</div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
};

export default ResumenParticipantes;
