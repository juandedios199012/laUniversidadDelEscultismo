import { MapPin } from 'lucide-react';
import type { PuntoEncuentroAireLibre } from '@/services/actividadesExteriorService';
import { ComboboxBuscarCrear } from '@/components/ui/ComboboxBuscarCrear';

interface ComboboxPuntoEncuentroProps {
  puntos: PuntoEncuentroAireLibre[];
  loading: boolean;
  value?: string | null; // punto_encuentro_id seleccionado
  onChange: (id: string) => void;
  onAgregarNueva: (lugar: string) => Promise<PuntoEncuentroAireLibre | null>;
  placeholder?: string;
}

export function ComboboxPuntoEncuentro({
  puntos,
  loading,
  value,
  onChange,
  onAgregarNueva,
  placeholder,
}: ComboboxPuntoEncuentroProps) {
  return (
    <ComboboxBuscarCrear
      items={puntos}
      loading={loading}
      value={value}
      onChange={onChange}
      getId={(p) => p.id}
      getLabel={(p) => p.lugar}
      getSublabel={(p) => p.referencia}
      onCrear={onAgregarNueva}
      textoCrear={(t) => `Añadir "${t}" como nuevo punto de encuentro`}
      textoVacio="No se encontraron puntos de encuentro"
      icon={MapPin}
      placeholder={placeholder}
    />
  );
}
