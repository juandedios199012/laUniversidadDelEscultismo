/** Configuración > Tipos de Costo (rubros del costo por participante). */
import React from 'react';
import { Wallet } from 'lucide-react';
import { ActividadesExteriorService } from '../../services/actividadesExteriorService';
import { CatalogoSimpleConfig } from './CatalogoSimpleConfig';

const listar = () => ActividadesExteriorService.listarTiposCostoAireLibre(false);
const guardar = (d: { id: string | null; descripcion: string; activo: boolean }) =>
  ActividadesExteriorService.upsertTipoCostoAireLibre(d);
const eliminar = (id: string) => ActividadesExteriorService.eliminarTipoCostoAireLibre(id);

const TiposCostoAireLibre: React.FC = () => (
  <CatalogoSimpleConfig
    titulo="Tipos de Costo"
    descripcion="Administra los rubros de costo (Transporte, Alimentación, Materiales...) que componen el costo por participante de una actividad de Aire Libre."
    Icono={Wallet}
    nombreItem="tipo de costo"
    placeholder="Ej: Transporte, Alimentación, Materiales..."
    ayudaActivo="Solo los tipos activos se ofrecen al crear actividades."
    listar={listar}
    guardar={guardar}
    eliminar={eliminar}
  />
);

export default TiposCostoAireLibre;
