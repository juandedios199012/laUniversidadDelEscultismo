/**
 * Configuración > Rubros: catálogo único de gasto de Aire Libre.
 * Lo usan el costo por participante, las compras, el presupuesto y el
 * reporte financiero (reemplaza a "Tipos de Costo" y "Categorías de Compra").
 */
import React from 'react';
import { Wallet } from 'lucide-react';
import { RubrosService } from '../../services/rubrosService';
import { CatalogoSimpleConfig } from './CatalogoSimpleConfig';

const listar = () => RubrosService.listar(false);

const RubrosAireLibre: React.FC = () => (
  <CatalogoSimpleConfig
    titulo="Rubros"
    descripcion="Rubros de gasto de las actividades de Aire Libre (Transporte, Alimentación, Logística…). Se usan en el costo por participante, las compras y el presupuesto, así puedes comparar lo presupuestado con lo gastado. Renombrar un rubro no afecta los registros existentes."
    Icono={Wallet}
    nombreItem="rubro"
    conIcono
    placeholder="Ej: Transporte, Alimentación, Logística..."
    ayudaActivo="Solo los rubros activos se ofrecen en formularios nuevos; los registros antiguos conservan el suyo."
    listar={listar}
    guardar={RubrosService.guardar}
    eliminar={RubrosService.eliminar}
  />
);

export default RubrosAireLibre;
