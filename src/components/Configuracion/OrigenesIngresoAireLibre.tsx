/**
 * Configuración > Orígenes de ingreso: de dónde viene el capital de una
 * actividad (Adelanto de tesorería, Préstamo, Donación, Rifas…).
 * El nombre es libre; el COMPORTAMIENTO (se devuelve o no, a quién) es una
 * lista cerrada: define cómo se registra en Finanzas.
 */
import React from 'react';
import { HandCoins } from 'lucide-react';
import {
  CATEGORIAS_ORIGEN_INGRESO,
  COMPORTAMIENTOS_ORIGEN,
  OrigenesIngresoService,
  type ComportamientoOrigen,
  type OrigenIngreso,
} from '../../services/finanzasActividadService';
import type { CategoriaFinanzas } from '../../services/finanzasService';
import { CatalogoSimpleConfig, type CampoCatalogo, type DatosGuardar } from './CatalogoSimpleConfig';

const enUso = (item: OrigenIngreso | null) => (item?.total_uso ?? 0) > 0;

const CAMPOS: CampoCatalogo<OrigenIngreso>[] = [
  {
    clave: 'comportamiento',
    etiqueta: 'Comportamiento',
    tipo: 'select',
    obligatorio: true,
    opciones: COMPORTAMIENTOS_ORIGEN.map((c) => ({ value: c.value, label: c.label })),
    valor: (item) => item?.comportamiento ?? 'INGRESO',
    columna: (item) => COMPORTAMIENTOS_ORIGEN.find((c) => c.value === item.comportamiento)?.label ?? item.comportamiento,
    bloqueado: enUso,
    ayuda: 'Define si el dinero se devuelve y cómo se registra en Finanzas.',
  },
  {
    clave: 'categoria_finanzas',
    etiqueta: 'Categoría en Finanzas',
    tipo: 'select',
    obligatorio: true,
    opciones: CATEGORIAS_ORIGEN_INGRESO.map((c) => ({ value: c.value, label: `${c.emoji} ${c.label}` })),
    valor: (item) => item?.categoria_finanzas ?? 'OTROS_INGRESOS',
    visible: (v) => v.comportamiento === 'INGRESO',
    bloqueado: enUso,
  },
];

const listar = () => OrigenesIngresoService.listar(false);
const guardar = (d: DatosGuardar) =>
  OrigenesIngresoService.guardar({
    id: d.id,
    descripcion: d.descripcion,
    icono: d.icono,
    activo: d.activo,
    comportamiento: d.campos.comportamiento as ComportamientoOrigen,
    categoria_finanzas: (d.campos.categoria_finanzas as CategoriaFinanzas | undefined) ?? null,
  });

const OrigenesIngresoAireLibre: React.FC = () => (
  <CatalogoSimpleConfig
    titulo="Orígenes de ingreso"
    descripcion="De dónde viene el capital de una actividad (además de las cuotas). Ej.: Subvención municipal → Ingreso · Donación. Un origen en uso no cambia de comportamiento: crea otro."
    Icono={HandCoins}
    nombreItem="origen"
    conIcono
    campos={CAMPOS}
    placeholder="Ej: Subvención municipal, Aporte de la parroquia..."
    ayudaActivo="Solo los orígenes activos se ofrecen al registrar un ingreso."
    listar={listar}
    guardar={guardar}
    eliminar={OrigenesIngresoService.eliminar}
  />
);

export default OrigenesIngresoAireLibre;
