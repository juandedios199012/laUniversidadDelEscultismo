/** Configuración > Tipos de Actividad de Aire Libre. */
import React from 'react';
import { Tent } from 'lucide-react';
import { ActividadesExteriorService } from '../../services/actividadesExteriorService';
import { CatalogoSimpleConfig } from './CatalogoSimpleConfig';

const listar = () => ActividadesExteriorService.listarTiposActividadAireLibre(false);
const guardar = (d: { id: string | null; descripcion: string; activo: boolean }) =>
  ActividadesExteriorService.upsertTipoActividadAireLibre(d);
const eliminar = (id: string) => ActividadesExteriorService.eliminarTipoActividadAireLibre(id);

const TiposActividadAireLibre: React.FC = () => (
  <CatalogoSimpleConfig
    titulo="Tipos de Actividad"
    descripcion="Administra las opciones disponibles al crear una actividad de Aire Libre (Campamento, Paseo, etc.)."
    Icono={Tent}
    nombreItem="tipo de actividad"
    placeholder="Ej: Campamento, Paseo, Servicio Comunitario..."
    ayudaActivo="Solo los tipos activos se ofrecen al crear actividades."
    listar={listar}
    guardar={guardar}
    eliminar={eliminar}
  />
);

export default TiposActividadAireLibre;
