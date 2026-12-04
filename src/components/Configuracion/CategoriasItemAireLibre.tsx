/**
 * Configuración > Categorías de Ítems (Logística y Materiales).
 * Cada categoría pertenece a un rubro: el rubro de cada ítem se deduce de
 * su categoría, así el presupuesto agrupa por rubro sin elegirlo dos veces.
 */
import React, { useState } from 'react';
import { Boxes } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CategoriasItemService,
  RubrosService,
  type AmbitoCategoria,
  type CategoriaItem,
} from '../../services/rubrosService';
import { CatalogoSimpleConfig, type DatosGuardar } from './CatalogoSimpleConfig';

const aItem = (c: CategoriaItem) => ({ ...c, grupo_id: c.rubro_id, grupo_nombre: c.rubro_nombre ?? null });

// Funciones estables (fuera del componente): no provocan recargas en cada render
const CONFIG: Record<AmbitoCategoria, {
  titulo: string;
  placeholder: string;
  listar: () => Promise<ReturnType<typeof aItem>[]>;
  guardar: (d: DatosGuardar) => ReturnType<typeof CategoriasItemService.guardar>;
}> = {
  LOGISTICA: {
    titulo: 'Categorías de Logística',
    placeholder: 'Ej: Carpas, Cocina, Iluminación...',
    listar: () => CategoriasItemService.listar('LOGISTICA').then((l) => l.map(aItem)),
    guardar: (d) => CategoriasItemService.guardar('LOGISTICA', d),
  },
  MATERIAL: {
    titulo: 'Categorías de Materiales',
    placeholder: 'Ej: Papelería, Premios, Decoración...',
    listar: () => CategoriasItemService.listar('MATERIAL').then((l) => l.map(aItem)),
    guardar: (d) => CategoriasItemService.guardar('MATERIAL', d),
  },
};

const GRUPO_RUBRO = { etiqueta: 'Rubro', listarOpciones: () => RubrosService.listar(false) };

const CategoriasItemAireLibre: React.FC = () => {
  const [ambito, setAmbito] = useState<AmbitoCategoria>('LOGISTICA');
  const c = CONFIG[ambito];

  return (
    <div>
      <div className="max-w-3xl mx-auto px-6 pt-6">
        <Tabs value={ambito} onValueChange={(v) => setAmbito(v as AmbitoCategoria)}>
          <TabsList aria-label="Tipo de ítem">
            <TabsTrigger value="LOGISTICA">Logística</TabsTrigger>
            <TabsTrigger value="MATERIAL">Materiales</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <CatalogoSimpleConfig
        key={ambito}
        titulo={c.titulo}
        descripcion="Cada categoría pertenece a un rubro: los ítems de esa categoría suman a ese rubro en el presupuesto. Renombrar una categoría no afecta los ítems existentes."
        Icono={Boxes}
        nombreItem="categoría"
        femenino
        conIcono
        grupo={GRUPO_RUBRO}
        placeholder={c.placeholder}
        ayudaActivo="Solo las categorías activas se ofrecen al agregar ítems; los ítems antiguos conservan la suya."
        listar={c.listar}
        guardar={c.guardar}
        eliminar={CategoriasItemService.eliminar}
      />
    </div>
  );
};

export default CategoriasItemAireLibre;
