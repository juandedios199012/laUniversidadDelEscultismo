/**
 * Configuración > Modalidades: ¿cómo se consigue un ítem de Logística o
 * Materiales? (Compra, Alquiler, Préstamo, Inventario, Donación…).
 * El nombre es libre; la FORMA DE COBRO es una lista cerrada que define el
 * costo en el presupuesto. El cobro por día es exclusivo de "Alquiler".
 */
import React from 'react';
import { Handshake } from 'lucide-react';
import { ModalidadesService, type Modalidad } from '../../services/modalidadesService';
import { FORMAS_COBRO, type FormaCobro } from '../../utils/modalidadesObtencion';
import { CatalogoSimpleConfig, type CampoCatalogo, type DatosGuardar } from './CatalogoSimpleConfig';

const AMBITOS = [
  { value: 'LOGISTICA', label: 'Logística' },
  { value: 'MATERIAL', label: 'Materiales' },
];

const CAMPOS: CampoCatalogo<Modalidad>[] = [
  {
    clave: 'cobro',
    etiqueta: 'Forma de cobro',
    tipo: 'select',
    obligatorio: true,
    // "Por día" no se ofrece al crear: es exclusivo de Alquiler (la BD lo exige);
    // como opción "inactiva" solo aparece cuando ya es el valor actual.
    opciones: FORMAS_COBRO.map((f) => ({ value: f.value, label: `${f.label} — ${f.ayuda}`, activo: f.value !== 'POR_DIA' })),
    valor: (item) => item?.cobro ?? 'POR_UNIDAD',
    columna: (item) => FORMAS_COBRO.find((f) => f.value === item.cobro)?.label ?? item.cobro,
    bloqueado: (item) => item?.codigo === 'ALQUILER' || (item?.total_uso ?? 0) > 0,
  },
  {
    clave: 'ambitos',
    etiqueta: 'Dónde se usa',
    tipo: 'casillas',
    obligatorio: true,
    opciones: AMBITOS,
    valor: (item) => (item ? AMBITOS.filter((a) => (a.value === 'LOGISTICA' ? item.en_logistica : item.en_materiales)).map((a) => a.value) : ['LOGISTICA', 'MATERIAL']),
    columna: (item) => [item.en_logistica && 'Logística', item.en_materiales && 'Materiales'].filter(Boolean).join(', '),
  },
];

const listar = () => ModalidadesService.listar(undefined, false);
const guardar = (d: DatosGuardar) => {
  const ambitos = (d.campos.ambitos as string[]) ?? [];
  return ModalidadesService.guardar({
    id: d.id,
    descripcion: d.descripcion,
    icono: d.icono,
    activo: d.activo,
    cobro: d.campos.cobro as FormaCobro,
    en_logistica: ambitos.includes('LOGISTICA'),
    en_materiales: ambitos.includes('MATERIAL'),
  });
};

const ModalidadesAireLibre: React.FC = () => (
  <CatalogoSimpleConfig
    titulo="Modalidades"
    descripcion="Cómo se consigue un ítem de Logística o Materiales. La forma de cobro define su costo en el presupuesto: Sin costo (propio) y Aporte de terceros no suman; los aportes de terceros se valorizan en el costo real de la actividad. El cobro por día es exclusivo de Alquiler."
    Icono={Handshake}
    nombreItem="modalidad"
    femenino
    conIcono
    campos={CAMPOS}
    placeholder="Ej: Préstamo de otro grupo, Canje..."
    ayudaActivo="Solo las modalidades activas se ofrecen al agregar ítems; los ítems antiguos conservan la suya."
    listar={listar}
    guardar={guardar}
    eliminar={ModalidadesService.eliminar}
  />
);

export default ModalidadesAireLibre;
