/** Configuración > Categorías de Compra (pestaña Compras de Aire Libre). */
import React from 'react';
import { Tags } from 'lucide-react';
import { CategoriasCompraService } from '../../services/categoriasCompraService';
import { CatalogoSimpleConfig } from './CatalogoSimpleConfig';

const listar = () => CategoriasCompraService.listar(false);

const CategoriasCompraAireLibre: React.FC = () => (
  <CatalogoSimpleConfig
    titulo="Categorías de Compra"
    descripcion="Administra las categorías que se eligen al registrar una compra de una actividad de Aire Libre. Renombrar una categoría no afecta las compras ya registradas."
    Icono={Tags}
    nombreItem="categoría"
    femenino
    conIcono
    placeholder="Ej: Transporte, Alimentación, Botiquín..."
    ayudaActivo="Solo las categorías activas se ofrecen al registrar una compra."
    listar={listar}
    guardar={CategoriasCompraService.guardar}
    eliminar={CategoriasCompraService.eliminar}
  />
);

export default CategoriasCompraAireLibre;
