/**
 * Pestaña "💰 Finanzas" de una actividad: todo el dinero en un solo lugar
 * (antes repartido en Presupuesto y Compras).
 *
 *   Caja        ¿cuánto tengo? · por devolver
 *   Ingresos    cuotas (resumen) + capital (adelantos, préstamos, donaciones…)
 *   Gastos      compras directas
 *   Presupuesto planificado vs gastado por rubro
 *
 * Cada sección respeta los permisos que ya existían (no se crearon nuevos):
 *   Caja / Ingresos → tab_presupuesto o gestionar_pagos
 *   Gastos          → tab_compras
 *   Presupuesto     → tab_presupuesto
 */
import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ActividadExteriorCompleta } from '@/services/actividadesExteriorService';
import type { FondoActividad } from '@/services/finanzasActividadService';
import type { FinanzasActividadState } from '../hooks/useFinanzasActividad';
import PresupuestoDashboard from '../components/PresupuestoDashboard';
import CajaActividad from './CajaActividad';
import IngresosActividad from './IngresosActividad';
import GastosActividad from './GastosActividad';
import RegistrarFondoDialog from './RegistrarFondoDialog';
import DevolverFondoDialog from './DevolverFondoDialog';

export interface PermisosFinanzas {
  verCaja: boolean;
  gestionarIngresos: boolean;
  verGastos: boolean;
  registrarCompras: boolean;
  editarCompras: boolean;
  eliminarCompras: boolean;
  verPresupuesto: boolean;
}

interface Props {
  actividad: ActividadExteriorCompleta;
  finanzas: FinanzasActividadState;
  permisos: PermisosFinanzas;
  /** Recarga la actividad (compras) y la caja. */
  onCambio: () => void;
}

const FinanzasActividadTab: React.FC<Props> = ({ actividad, finanzas, permisos, onCambio }) => {
  const secciones = [
    permisos.verCaja && 'caja',
    permisos.verCaja && 'ingresos',
    permisos.verGastos && 'gastos',
    permisos.verPresupuesto && 'presupuesto',
  ].filter(Boolean) as string[];
  const [seccion, setSeccion] = useState(secciones[0] ?? 'caja');
  const [registrarAbierto, setRegistrarAbierto] = useState(false);
  const [fondoADevolver, setFondoADevolver] = useState<FondoActividad | null>(null);
  const { caja, fondos, cargando, error } = finanzas;

  if (secciones.length === 0) return null;

  const cargandoCaja = !caja && cargando;
  const sinCaja = (
    <p className="text-sm text-muted-foreground py-8 text-center" role="status">
      {cargandoCaja ? <Loader2 className="h-6 w-6 animate-spin mx-auto" aria-label="Cargando" /> : error || 'Sin datos'}
    </p>
  );

  return (
    <>
      <Tabs value={seccion} onValueChange={setSeccion}>
        <TabsList aria-label="Secciones de finanzas" className="mb-4">
          {secciones.includes('caja') && <TabsTrigger value="caja">Caja</TabsTrigger>}
          {secciones.includes('ingresos') && <TabsTrigger value="ingresos">Ingresos</TabsTrigger>}
          {secciones.includes('gastos') && <TabsTrigger value="gastos">Gastos</TabsTrigger>}
          {secciones.includes('presupuesto') && <TabsTrigger value="presupuesto">Presupuesto</TabsTrigger>}
        </TabsList>

        <TabsContent value="caja">
          {caja ? (
            <CajaActividad caja={caja} fondos={fondos} puedeGestionar={permisos.gestionarIngresos} onDevolver={setFondoADevolver} />
          ) : sinCaja}
        </TabsContent>

        <TabsContent value="ingresos">
          {caja ? (
            <IngresosActividad
              caja={caja}
              fondos={fondos}
              puedeGestionar={permisos.gestionarIngresos}
              onRegistrar={() => setRegistrarAbierto(true)}
              onDevolver={setFondoADevolver}
              onCambio={onCambio}
            />
          ) : sinCaja}
        </TabsContent>

        <TabsContent value="gastos">
          <GastosActividad
            actividadId={actividad.id}
            compras={actividad.compras ?? []}
            presupuesto={actividad.presupuesto ?? []}
            caja={caja}
            puedeRegistrar={permisos.registrarCompras}
            puedeEditar={permisos.editarCompras}
            puedeEliminar={permisos.eliminarCompras}
            onCambio={onCambio}
          />
        </TabsContent>

        <TabsContent value="presupuesto">
          <PresupuestoDashboard actividadId={actividad.id} actividadNombre={actividad.nombre} />
        </TabsContent>
      </Tabs>

      <RegistrarFondoDialog
        open={registrarAbierto}
        onOpenChange={setRegistrarAbierto}
        actividadId={actividad.id}
        onSuccess={onCambio}
      />
      <DevolverFondoDialog
        fondo={fondoADevolver}
        saldoCaja={caja?.saldo ?? 0}
        onOpenChange={(o) => !o && setFondoADevolver(null)}
        onSuccess={onCambio}
      />
    </>
  );
};

export default FinanzasActividadTab;
