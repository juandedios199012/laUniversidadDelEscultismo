/**
 * "Buscar o crear" Grupo Scout. Si no existe, abre el alta rápida
 * (GrupoScoutExternoDialog) con lo escrito como nombre.
 */
import { useState } from 'react';
import { Flag } from 'lucide-react';
import { ComboboxBuscarCrear } from '@/components/ui/ComboboxBuscarCrear';
import { etiquetaGrupo, type GrupoScoutOpcion } from '@/services/participantesExternosService';
import GrupoScoutExternoDialog from '../dialogs/GrupoScoutExternoDialog';

interface Props {
  grupos: GrupoScoutOpcion[];
  loading: boolean;
  value?: string | null;
  onChange: (id: string) => void;
  /** Se llama tras crear un grupo, para recargar la lista. */
  onGrupoCreado: (id: string) => Promise<void> | void;
  invalid?: boolean;
  id?: string;
}

export function ComboboxGrupoScout({ grupos, loading, value, onChange, onGrupoCreado, invalid, id }: Props) {
  const [nombreNuevo, setNombreNuevo] = useState<string | null>(null);

  return (
    <>
      <ComboboxBuscarCrear
        id={id}
        items={grupos}
        loading={loading}
        value={value}
        onChange={onChange}
        getId={(g) => g.id}
        getLabel={etiquetaGrupo}
        getSublabel={(g) => g.localidad + (g.es_externo ? '' : ' · grupo propio')}
        getTextoBusqueda={(g) => g.localidad}
        onCrear={async (texto) => {
          setNombreNuevo(texto);
          return null; // la creación sigue en el diálogo
        }}
        textoCrear={(t) => `Crear grupo "${t}"`}
        textoVacio="No se encontraron grupos"
        icon={Flag}
        placeholder="Buscar por región, numeral o nombre"
        invalid={invalid}
      />
      <GrupoScoutExternoDialog
        open={nombreNuevo !== null}
        onOpenChange={(o) => !o && setNombreNuevo(null)}
        nombreInicial={nombreNuevo ?? ''}
        onCreado={async (grupoId) => {
          await onGrupoCreado(grupoId);
          onChange(grupoId);
        }}
      />
    </>
  );
}
