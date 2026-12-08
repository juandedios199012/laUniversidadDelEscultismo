/**
 * Pestaña "💰 Finanzas" de una actividad: todo el dinero en un solo lugar
 * (antes repartido en Presupuesto y Compras).
 *
 *   Caja        ¿cuánto tengo? · por devolver
 *   Ingresos    cuotas (resumen) + capital (adelantos, préstamos, donaciones…)
 *   Gastos      compras directas
 *   Costo real  desembolso + aportes en especie valorizados
 *   Presupuesto planificado vs gastado por rubro
 *   Cierre      revisión, arqueo, acta de liquidación (206)
 *
 * Liquidada la actividad, todo queda en solo lectura (el servidor también
 * lo bloquea) hasta que alguien con "Aprobar gastos" la reabra con motivo.
 *
 * Cada sección respeta los permisos que ya existían (no se crearon nuevos):
 *   Caja / Ingresos → tab_presupuesto o gestionar_pagos
 *   Gastos          → tab_compras
 *   Presupuesto     → tab_presupuesto
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ActividadExteriorCompleta } from '@/services/actividadesExteriorService';
import {
  LiquidacionActividadService,
  type EstadoLiquidacion,
  type FondoActividad,
} from '@/services/finanzasActividadService';
import { formatearFecha } from '@/utils/dateUtils';
import type { FinanzasActividadState } from '../hooks/useFinanzasActividad';
import PresupuestoDashboard from '../components/PresupuestoDashboard';
import CajaActividad from './CajaActividad';
import IngresosActividad from './IngresosActividad';
import GastosActividad from './GastosActividad';
import CostoRealActividad from './CostoRealActividad';
import RegistrarFondoDialog from './RegistrarFondoDialog';
import DevolverFondoDialog from './DevolverFondoDialog';
import LiquidacionActividad from './LiquidacionActividad';

export interface PermisosFinanzas {
  verCaja: boolean;
  gestionarIngresos: boolean;
  verGastos: boolean;
  registrarCompras: boolean;
  editarCompras: boolean;
  anularCompras: boolean;
  /** Anotar el valor de referencia de los aportes en especie. */
  valorizarAportes: boolean;
  verPresupuesto: boolean;
  /** Liquidar (cierre con arqueo) y reabrir: "Aprobar gastos". */
  liquidar: boolean;
}

interface Props {
  actividad: ActividadExteriorCompleta;
  finanzas: FinanzasActividadState;
  permisos: PermisosFinanzas;
  /** Recarga la actividad (compras) y la caja. */
  onCambio: () => void;
}

const FinanzasActividadTab: React.FC<Props> = ({ actividad, finanzas, permisos: permisosBase, onCambio }) => {
  const { caja, fondos, cargando, error } = finanzas;
  const [liquidacion, setLiquidacion] = useState<EstadoLiquidacion | null>(null);
  const [cargandoLiquidacion, setCargandoLiquidacion] = useState(false);

  const cargarLiquidacion = useCallback(async () => {
    if (!permisosBase.verCaja) return;
    setCargandoLiquidacion(true);
    try {
      setLiquidacion(await LiquidacionActividadService.obtenerEstado(actividad.id));
    } catch {
      setLiquidacion(null);
    } finally {
      setCargandoLiquidacion(false);
    }
  }, [actividad.id, permisosBase.verCaja]);

  // La revisión depende de la caja y del estado: se recarga cuando cambian
  useEffect(() => {
    cargarLiquidacion();
  }, [cargarLiquidacion, caja, actividad.estado]);

  const liquidada = liquidacion?.vigente ?? null;
  const permisos: PermisosFinanzas = liquidada
    ? { ...permisosBase, gestionarIngresos: false, registrarCompras: false, editarCompras: false, anularCompras: false, valorizarAportes: false }
    : permisosBase;

  const secciones = [
    permisos.verCaja && 'caja',
    permisos.verCaja && 'ingresos',
    permisos.verGastos && 'gastos',
    permisos.verCaja && 'costo',
    permisos.verPresupuesto && 'presupuesto',
    permisos.verCaja && 'cierre',
  ].filter(Boolean) as string[];
  const [seccion, setSeccion] = useState(secciones[0] ?? 'caja');
  const [registrarAbierto, setRegistrarAbierto] = useState(false);
  const [fondoADevolver, setFondoADevolver] = useState<FondoActividad | null>(null);

  if (secciones.length === 0) return null;

  const cargandoCaja = !caja && cargando;
  const sinCaja = (
    <p className="text-sm text-muted-foreground py-8 text-center" role="status">
      {cargandoCaja ? <Loader2 className="h-6 w-6 animate-spin mx-auto" aria-label="Cargando" /> : error || 'Sin datos'}
    </p>
  );

  return (
    <>
      {liquidada && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          <Lock className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            Actividad liquidada el {formatearFecha(liquidada.liquidado_at, { day: '2-digit', month: 'short', year: 'numeric' })}:
            las finanzas están en solo lectura. Para corregir algo, reábrela desde <strong>Cierre</strong>.
          </p>
        </div>
      )}
      <Tabs value={seccion} onValueChange={setSeccion}>
        <TabsList aria-label="Secciones de finanzas" className="mb-4">
          {secciones.includes('caja') && <TabsTrigger value="caja">Caja</TabsTrigger>}
          {secciones.includes('ingresos') && <TabsTrigger value="ingresos">Ingresos</TabsTrigger>}
          {secciones.includes('gastos') && <TabsTrigger value="gastos">Gastos</TabsTrigger>}
          {secciones.includes('costo') && <TabsTrigger value="costo">Costo real</TabsTrigger>}
          {secciones.includes('presupuesto') && <TabsTrigger value="presupuesto">Presupuesto</TabsTrigger>}
          {secciones.includes('cierre') && <TabsTrigger value="cierre">Cierre</TabsTrigger>}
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
            puedeAnular={permisos.anularCompras}
            onCambio={onCambio}
          />
        </TabsContent>

        <TabsContent value="costo">
          {caja ? (
            <CostoRealActividad
              actividadId={actividad.id}
              caja={caja}
              puedeValorizar={permisos.valorizarAportes}
              onCambio={onCambio}
            />
          ) : sinCaja}
        </TabsContent>

        <TabsContent value="presupuesto">
          <PresupuestoDashboard actividadId={actividad.id} actividadNombre={actividad.nombre} />
        </TabsContent>

        <TabsContent value="cierre">
          <LiquidacionActividad
            actividadId={actividad.id}
            estado={liquidacion}
            cargando={cargandoLiquidacion}
            puedeLiquidar={permisos.liquidar}
            onCambio={() => { onCambio(); cargarLiquidacion(); }}
          />
        </TabsContent>
      </Tabs>

      <RegistrarFondoDialog
        open={registrarAbierto}
        onOpenChange={setRegistrarAbierto}
        actividadId={actividad.id}
        onSuccess={onCambio}
      />
      <DevolverFondoDialog
        actividadId={actividad.id}
        fondo={fondoADevolver}
        saldoCaja={caja?.saldo ?? 0}
        onOpenChange={(o) => !o && setFondoADevolver(null)}
        onSuccess={onCambio}
      />
    </>
  );
};

export default FinanzasActividadTab;
