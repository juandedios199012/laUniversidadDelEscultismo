/**
 * Tab de Reportes para Actividades al Aire Libre
 * KPIs, estadísticas y exportación de datos
 */

import React, { useState, useEffect } from 'react';
import {
  BarChart3, FileSpreadsheet, FileDown, Users, Wallet, Package,
  Calendar, CheckCircle, Download
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ActividadesExteriorService, ActividadExteriorCompleta, DashboardInventario, DashboardPresupuesto } from '@/services/actividadesExteriorService';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ANEXOS_AIRE_LIBRE } from '@/modules/reports/services/anexosAireLibreRegistry';
import { generarExpedienteActividad } from '@/modules/reports/services/expedienteActividadService';
import { generarExpedienteExcel } from '@/modules/reports/services/expedienteExcelService';
import { agregarHoja, descargarLibro, nuevoLibro } from '@/modules/reports/services/excelLibro';
import { ReportStatus } from '@/modules/reports/types/reportTypes';
import { Aprobador, AprobadoresService } from '@/services/aprobadoresService';
import {
  totalesPagosExternos,
  nombreGrupoPatrulla,
  GRUPO_PROPIO,
  type PagosExternos,
  type ParticipanteExterno,
  type PatrullaExterna,
} from '@/services/participantesExternosService';
import type { CajaActividad } from '@/services/finanzasActividadService';
import { formatMonto } from '@/utils/formatoMoneda';

interface ReportesTabProps {
  actividad: ActividadExteriorCompleta;
  /** Pagos de patrullas externas (respaldo si no hay caja). */
  pagosExternos?: PagosExternos | null;
  /** Participantes y patrullas externas: cuentan en el total y en la exportación. */
  participantesExternos?: ParticipanteExterno[];
  patrullasExternas?: PatrullaExterna[];
  /**
   * Caja de la actividad (api_obtener_caja_actividad): misma fuente que la
   * cabecera, la pestaña Finanzas y el PDF. Incluye cuotas de externos,
   * capital y devoluciones.
   */
  caja?: CajaActividad | null;
}

// Tipos de reporte disponibles
const TIPOS_REPORTE = [
  { id: 'participantes', label: '👥 Participantes', icon: Users },
  { id: 'presupuesto', label: '💰 Presupuesto', icon: Wallet },
  { id: 'inventario', label: '📦 Inventario (Items)', icon: Package },
  { id: 'inventario_ingresos', label: '📥 Ingresos Consolidado', icon: Package },
  { id: 'inventario_prestador', label: '🔄 Por Prestador', icon: Package },
  { id: 'compras', label: '🛒 Compras', icon: FileSpreadsheet },
  { id: 'programa', label: '📅 Programa', icon: Calendar },
];

// Campos exportables por tipo de reporte
const CAMPOS_REPORTE: Record<string, { id: string; label: string; default: boolean }[]> = {
  participantes: [
    { id: 'scout_nombre', label: 'Nombre', default: true },
    { id: 'grupo', label: 'Grupo', default: true },
    { id: 'scout_codigo', label: 'Código', default: true },
    { id: 'patrulla_nombre', label: 'Patrulla', default: true },
    { id: 'monto_a_pagar', label: 'Cuota', default: true },
    { id: 'monto_pagado', label: 'Pagado', default: true },
    { id: 'estado_autorizacion', label: 'Autorización', default: true },
    { id: 'confirmado', label: 'Confirmado', default: false },
  ],
  presupuesto: [
    { id: 'concepto', label: 'Concepto', default: true },
    { id: 'categoria', label: 'Categoría', default: true },
    { id: 'origen', label: 'Origen', default: false },
    { id: 'cantidad', label: 'Cantidad', default: true },
    { id: 'precio_unitario', label: 'P. Unit.', default: true },
    { id: 'monto_total', label: 'Estimado', default: true },
    { id: 'monto_ejecutado', label: 'Gastado', default: true },
    { id: 'estado', label: 'Estado', default: true },
    { id: 'proveedor', label: 'Proveedor', default: false },
  ],
  inventario: [
    { id: 'nombre', label: 'Nombre', default: true },
    { id: 'categoria', label: 'Categoría', default: true },
    { id: 'cantidad', label: 'Cantidad', default: true },
    { id: 'tipo_propiedad', label: 'Tipo', default: true },
    { id: 'prestado_por', label: 'Prestado por', default: true },
    { id: 'asignado_a', label: 'Asignado a', default: true },
    { id: 'estado', label: 'Estado', default: true },
    { id: 'condicion', label: 'Condición', default: false },
  ],
  inventario_ingresos: [
    { id: 'nombre', label: 'Producto', default: true },
    { id: 'categoria', label: 'Categoría', default: true },
    { id: 'tipo_propiedad', label: 'Tipo', default: true },
    { id: 'prestador', label: 'Prestado por', default: true },
    { id: 'cantidad_ingresada', label: 'Cantidad', default: true },
    { id: 'cantidad_devuelta', label: 'Devueltos', default: true },
    { id: 'cantidad_pendiente', label: 'Pendientes', default: true },
  ],
  inventario_prestador: [
    { id: 'prestador', label: 'Prestador', default: true },
    { id: 'contacto', label: 'Contacto', default: true },
    { id: 'total_items', label: 'Total Items', default: true },
    { id: 'devueltos', label: 'Devueltos', default: true },
    { id: 'pendientes', label: 'Pendientes', default: true },
    { id: 'productos', label: 'Detalle Productos', default: true },
  ],
  compras: [
    { id: 'concepto', label: 'Concepto', default: true },
    { id: 'descripcion', label: 'Descripción', default: false },
    { id: 'cantidad', label: 'Cantidad', default: true },
    { id: 'precio_unitario', label: 'P. Unit.', default: true },
    { id: 'monto_total', label: 'Total', default: true },
    { id: 'proveedor', label: 'Proveedor', default: true },
    { id: 'fecha_compra', label: 'Fecha', default: true },
  ],
  programa: [
    { id: 'dia', label: 'Día', default: true },
    { id: 'fecha', label: 'Fecha', default: true },
    { id: 'hora_inicio', label: 'Hora Inicio', default: true },
    { id: 'hora_fin', label: 'Hora Fin', default: true },
    { id: 'titulo', label: 'Título', default: true },
    { id: 'responsable', label: 'Responsable', default: true },
    { id: 'materiales', label: 'Materiales', default: false },
  ],
};

const ReportesTab: React.FC<ReportesTabProps> = ({
  actividad,
  pagosExternos,
  participantesExternos = [],
  patrullasExternas = [],
  caja = null,
}) => {
  const [inventarioDashboard, setInventarioDashboard] = useState<DashboardInventario | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Estado de exportación
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [tipoReporte, setTipoReporte] = useState('participantes');
  const [camposSeleccionados, setCamposSeleccionados] = useState<string[]>([]);
  const [formatoExport, setFormatoExport] = useState<'pdf' | 'excel'>('pdf');
  const [exportando, setExportando] = useState(false);
  const [generandoAnexoId, setGenerandoAnexoId] = useState<string | null>(null);
  const [generandoExpediente, setGenerandoExpediente] = useState<'pdf' | 'excel' | null>(null);
  // Anexo 1: destinatario (Aprobador); si hay uno solo se usa directo
  const [aprobadores, setAprobadores] = useState<Aprobador[]>([]);
  const [aprobadorId, setAprobadorId] = useState('');
  const [dashboardPresupuesto, setDashboardPresupuesto] = useState<DashboardPresupuesto | null>(null);

  useEffect(() => {
    cargarDatos();
  }, [actividad.id]);

  useEffect(() => {
    AprobadoresService.listar()
      .then((lista) => {
        setAprobadores(lista);
        if (lista.length === 1) setAprobadorId(lista[0].id);
      })
      .catch(() => setAprobadores([]));
  }, []);

  useEffect(() => {
    // Inicializar campos por defecto al cambiar tipo de reporte
    const camposDefault = CAMPOS_REPORTE[tipoReporte]
      ?.filter(c => c.default)
      .map(c => c.id) || [];
    setCamposSeleccionados(camposDefault);
  }, [tipoReporte]);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      const [dashboard, presupuesto] = await Promise.all([
        ActividadesExteriorService.dashboardInventario(actividad.id),
        ActividadesExteriorService.obtenerDashboardPresupuesto(actividad.id).catch(() => null),
      ]);
      setInventarioDashboard(dashboard);
      setDashboardPresupuesto(presupuesto);
    } catch (error) {
      console.error('Error cargando datos:', error);
    } finally {
      setLoading(false);
    }
  };

  /** Todas las pestañas de la actividad, con todos sus valores, en PDF o Excel. */
  const generarExpediente = async (formato: 'pdf' | 'excel') => {
    setGenerandoExpediente(formato);
    try {
      const resultado = formato === 'pdf'
        ? await generarExpedienteActividad(actividad.id)
        : await generarExpedienteExcel(actividad.id);
      if (resultado.status === ReportStatus.SUCCESS) {
        toast.success(`Expediente completo (${formato === 'pdf' ? 'PDF' : 'Excel'}) generado`);
      } else {
        toast.error(resultado.error || 'No se pudo generar el expediente');
      }
    } finally {
      setGenerandoExpediente(null);
    }
  };

  const generarAnexo = async (anexo: (typeof ANEXOS_AIRE_LIBRE)[number]) => {
    const aprobador = aprobadores.find((a) => a.id === aprobadorId) ?? null;
    if (anexo.requiereAprobador && !aprobador) {
      toast.error(
        aprobadores.length
          ? 'Selecciona a quién va dirigido el Anexo 1'
          : 'Registra un Aprobador (Adultos → Aprobadores)',
      );
      return;
    }

    setGenerandoAnexoId(anexo.id);
    try {
      const resultado = await anexo.generar(actividad.id, { aprobador });
      if (resultado.status === ReportStatus.SUCCESS) {
        toast.success(`${anexo.label} generado correctamente`);
      } else {
        toast.error(resultado.error || `No se pudo generar ${anexo.label}`);
      }
    } finally {
      setGenerandoAnexoId(null);
    }
  };

  const totalesExternos = totalesPagosExternos(pagosExternos);

  // Patrulla de cada participante POR SU ENLACE (patrulla_actividad_id), igual
  // que la pestaña Participantes. Antes se leía patrulla_nombre, un campo antiguo
  // que ya no se llena: todos salían como "Sin patrulla".
  const grupoExterno = new Map(patrullasExternas.map((pa) => [pa.id, pa.grupo_nombre]));
  const infoPatrulla = new Map(
    (actividad.patrullas_actividad || []).map((pa) => [
      pa.id,
      { nombre: pa.nombre, grupo: nombreGrupoPatrulla(grupoExterno.get(pa.id) ?? pa.grupo_nombre) },
    ]),
  );
  const nombrePatrulla = (id?: string | null) => (id ? infoPatrulla.get(id)?.nombre : undefined) ?? 'Sin patrulla';

  // Distribución por patrulla: scouts del grupo + externos, con su grupo
  const distribucion = (() => {
    const filas = new Map<string, { nombre: string; grupo: string; scouts: number; externos: number }>();
    const sumar = (id: string | null | undefined, tipo: 'scouts' | 'externos') => {
      const clave = id && infoPatrulla.has(id) ? id : 'SIN';
      const info = clave === 'SIN' ? { nombre: 'Sin patrulla', grupo: '' } : infoPatrulla.get(clave)!;
      const fila = filas.get(clave) ?? { ...info, scouts: 0, externos: 0 };
      fila[tipo] += 1;
      filas.set(clave, fila);
    };
    (actividad.participantes || []).forEach((p) => sumar(p.patrulla_actividad_id, 'scouts'));
    participantesExternos.forEach((pe) => sumar(pe.patrulla_actividad_id, 'externos'));
    // Grupo propio primero, luego los externos; "Sin patrulla" al final
    const rango = (grupo: string) => (grupo === GRUPO_PROPIO ? 0 : grupo === '' ? 2 : 1);
    return [...filas.values()].sort((a, b) =>
      rango(a.grupo) - rango(b.grupo) || a.grupo.localeCompare(b.grupo) || a.nombre.localeCompare(b.nombre));
  })();

  // Cuotas: de la caja (BD) si está disponible; si no, el cálculo local de respaldo
  const cuotasEsperadasLocal = (actividad.participantes?.reduce(
    (sum, p) => sum + (p.monto_a_pagar ?? actividad.costo_por_participante ?? 0), 0,
  ) || 0) + totalesExternos.esperado;
  const cuotasPagadasLocal = (actividad.participantes?.reduce((sum, p) => sum + (p.monto_pagado || 0), 0) || 0)
    + totalesExternos.recaudado;

  // KPIs calculados
  const kpis = {
    totalScouts: actividad.participantes?.length || 0,
    totalExternos: participantesExternos.length,
    get totalParticipantes() {
      return this.totalScouts + this.totalExternos;
    },
    staff: actividad.staff?.length || 0,

    montoTotal: caja?.cuotas_esperadas ?? cuotasEsperadasLocal,
    montoPagado: caja ? caja.ingresos.cuotas_scouts + caja.ingresos.cuotas_externas : cuotasPagadasLocal,
    capital: caja?.ingresos.capital ?? 0,
    devoluciones: caja?.devoluciones ?? 0,
    porDevolver: caja?.por_devolver.total ?? 0,
    get porcentajeRecaudacion() {
      return this.montoTotal > 0 ? Math.round((this.montoPagado / this.montoTotal) * 100) : 0;
    },
    
    conAutorizacion: actividad.participantes?.filter(p => p.estado_autorizacion === 'FIRMADA' || p.estado_autorizacion === 'RECIBIDA').length || 0,
    get porcentajeAutorizacion() {
      // El Anexo 4 (autorización) aplica a los scouts del grupo, no a los externos
      return this.totalScouts > 0 ? Math.round((this.conAutorizacion / this.totalScouts) * 100) : 0;
    },
    
    // Gastado real: ítems planificados comprados + compras directas
    gastadoTotal: caja?.gastos.total ?? dashboardPresupuesto?.total_real
      ?? (actividad.compras?.reduce((sum, c) => sum + (c.monto_total || 0), 0) || 0),
    /** Mismo saldo que la caja: cuotas + capital − gastos − devoluciones. */
    get saldo() {
      return caja?.saldo ?? this.montoPagado + this.capital - this.gastadoTotal - this.devoluciones;
    },
    
    bloquesPrograma: actividad.programas?.reduce((sum: number, p) => sum + (p.bloques?.length || 0), 0) || 0,
    diasPrograma: actividad.programas?.length || 0,
    
    inventarioTotal: inventarioDashboard?.total_items || 0,
    inventarioPrestado: inventarioDashboard?.prestados || 0,
    inventarioPorDevolver: inventarioDashboard?.pendientes_devolucion || 0,
  };

  const handleAbrirExport = () => {
    setShowExportDialog(true);
  };

  const toggleCampo = (campoId: string) => {
    setCamposSeleccionados(prev => 
      prev.includes(campoId) 
        ? prev.filter(c => c !== campoId)
        : [...prev, campoId]
    );
  };

  const seleccionarTodos = () => {
    const todos = CAMPOS_REPORTE[tipoReporte]?.map(c => c.id) || [];
    setCamposSeleccionados(todos);
  };

  const deseleccionarTodos = () => {
    setCamposSeleccionados([]);
  };

  const obtenerDatos = async (): Promise<any[]> => {
    switch (tipoReporte) {
      case 'participantes': {
        const scouts = (actividad.participantes || []).map(p => ({
          scout_nombre: p.scout_nombre,
          grupo: GRUPO_PROPIO,
          scout_codigo: p.scout_codigo,
          patrulla_nombre: nombrePatrulla(p.patrulla_actividad_id),
          monto_a_pagar: formatMonto(p.monto_a_pagar ?? actividad.costo_por_participante),
          monto_pagado: formatMonto(p.monto_pagado),
          estado_autorizacion: p.estado_autorizacion || '-',
          confirmado: p.confirmado ? '✓ Sí' : '✗ No',
        }));
        // Externos: la cuota se paga por patrulla, no por persona
        const patrullaDe = new Map(patrullasExternas.map((pa) => [pa.id, pa]));
        const externos = participantesExternos.map((pe) => {
          const pa = pe.patrulla_actividad_id ? patrullaDe.get(pe.patrulla_actividad_id) : undefined;
          return {
            scout_nombre: `${pe.nombres} ${pe.apellidos}`,
            grupo: pa?.grupo_nombre ?? 'Externo',
            scout_codigo: pe.codigo_asociado || '-',
            patrulla_nombre: pa?.nombre ?? 'Sin patrulla',
            monto_a_pagar: formatMonto(actividad.costo_por_participante),
            monto_pagado: 'Pago por patrulla',
            estado_autorizacion: '-',
            confirmado: '-',
          };
        });
        return [...scouts, ...externos];
      }
      
      case 'presupuesto': {
        const detalle = await ActividadesExteriorService.obtenerDetallePresupuesto(actividad.id);
        return detalle.map(item => ({
          concepto: item.concepto,
          categoria: item.categoria || '-',
          origen: item.origen || '-',
          cantidad: `${item.cantidad_estimada}${item.unidad ? ` ${item.unidad}` : ''}`,
          precio_unitario: `S/ ${(Number(item.precio_estimado) || 0).toFixed(2)}`,
          monto_total: `S/ ${(Number(item.subtotal_estimado) || 0).toFixed(2)}`,
          monto_ejecutado: item.comprado ? `S/ ${(Number(item.subtotal_real) || 0).toFixed(2)}` : '-',
          estado: item.estado,
          proveedor: item.proveedor || item.lugar_compra || '-',
        }));
      }
      
      case 'inventario':
        const inventario = await ActividadesExteriorService.listarInventario(actividad.id);
        return inventario.map(item => ({
          nombre: item.nombre,
          categoria: item.categoria,
          cantidad: item.cantidad,
          tipo_propiedad: item.tipo_propiedad,
          prestado_por: item.prestado_por || '-',
          asignado_a: item.asignado_a || '-',
          estado: item.estado,
          condicion: item.condicion,
        }));
      
      case 'inventario_ingresos':
        // Reporte consolidado de ingresos (agrupado por producto)
        const ingresosData = await ActividadesExteriorService.reporteInventarioIngresos(actividad.id);
        return ingresosData.data.map(item => ({
          nombre: item.producto,
          categoria: item.categoria,
          tipo_propiedad: item.tipo_propiedad === 'PRESTADO' ? 'Prestado' : 
                          item.tipo_propiedad === 'GRUPO' ? 'Del Grupo' : 'Comprado',
          prestador: item.prestado_por || '-',
          cantidad_ingresada: item.cantidad_ingresada,
          cantidad_devuelta: item.cantidad_devuelta,
          cantidad_pendiente: item.cantidad_pendiente,
        }));
      
      case 'inventario_prestador':
        // Reporte por prestador (qué devolver a cada persona)
        const porPrestador = await ActividadesExteriorService.reportePorPrestador(actividad.id);
        return porPrestador.map(item => ({
          prestador: item.prestador,
          contacto: item.contacto || '-',
          total_items: item.total_items,
          devueltos: item.devueltos,
          pendientes: item.pendientes,
          productos: item.items.map((p: any) => 
            `${p.producto} (${p.cantidad})`
          ).join(', '),
        }));
      
      case 'compras':
        return (actividad.compras || []).map(c => ({
          concepto: c.concepto,
          descripcion: c.descripcion || '-',
          cantidad: c.cantidad,
          precio_unitario: `S/ ${(c.precio_unitario || 0).toFixed(2)}`,
          monto_total: `S/ ${(c.monto_total || 0).toFixed(2)}`,
          proveedor: c.proveedor || '-',
          fecha_compra: c.fecha_compra || '-',
        }));
      
      case 'programa':
        const bloques: { dia: string; fecha: string; hora_inicio: string; hora_fin: string; titulo: string; responsable: string; materiales: string }[] = [];
        (actividad.programas || []).forEach(dia => {
          (dia.bloques || []).forEach(b => {
            bloques.push({
              dia: dia.nombre || 'Sin nombre',
              fecha: dia.fecha,
              hora_inicio: b.hora_inicio || '-',
              hora_fin: b.hora_fin || '-',
              titulo: b.nombre,
              responsable: b.responsable_id || '-',
              materiales: b.materiales_necesarios || '-',
            });
          });
        });
        return bloques;
      
      default:
        return [];
    }
  };

  const exportarPDF = async (datos: any[]) => {
    const doc = new jsPDF();
    const camposInfo = CAMPOS_REPORTE[tipoReporte] || [];
    const columnas = camposInfo.filter(c => camposSeleccionados.includes(c.id));
    
    // Título
    doc.setFontSize(16);
    doc.text(actividad.nombre, 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Reporte de ${TIPOS_REPORTE.find(t => t.id === tipoReporte)?.label.replace(/[^\w\s]/gi, '')}`, 14, 28);
    doc.text(`Generado: ${new Date().toLocaleDateString('es-PE')}`, 14, 34);
    
    // Tabla
    autoTable(doc, {
      startY: 42,
      head: [columnas.map(c => c.label)],
      body: datos.map(row => columnas.map(c => row[c.id] || '-')),
      headStyles: { fillColor: [59, 130, 246] },
      styles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    
    doc.save(`${actividad.nombre.replace(/[^a-z0-9]/gi, '_')}_${tipoReporte}.pdf`);
  };

  const exportarExcel = async (datos: any[]) => {
    const columnas = (CAMPOS_REPORTE[tipoReporte] || []).filter((c) => camposSeleccionados.includes(c.id));
    const wb = nuevoLibro();
    agregarHoja(wb, tipoReporte, columnas.map((c) => ({ titulo: c.label, ancho: 18 })), datos.map((row) => columnas.map((c) => row[c.id])));
    await descargarLibro(wb, `${actividad.nombre.replace(/[^a-z0-9]/gi, '_')}_${tipoReporte}`);
  };

  const handleExportar = async () => {
    if (camposSeleccionados.length === 0) {
      toast.error('Selecciona al menos un campo para exportar');
      return;
    }

    setExportando(true);
    try {
      const datos = await obtenerDatos();
      
      if (datos.length === 0) {
        toast.warning('No hay datos para exportar');
        return;
      }

      if (formatoExport === 'pdf') {
        await exportarPDF(datos);
        toast.success('PDF generado correctamente');
      } else {
        await exportarExcel(datos);
        toast.success('Excel generado correctamente');
      }
      
      setShowExportDialog(false);
    } catch (error: any) {
      console.error('Error exportando:', error);
      toast.error('Error al exportar');
    } finally {
      setExportando(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header con acción de exportar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-blue-600" />
            Reportes y Estadísticas
          </h2>
          <p className="text-muted-foreground text-sm">
            KPIs de la actividad y exportación de datos
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => generarExpediente('pdf')}
            disabled={generandoExpediente !== null}
            className="gap-2"
            title="Todas las pestañas de la actividad con todos sus valores, listo para imprimir"
          >
            <Download className="h-4 w-4" />
            {generandoExpediente === 'pdf' ? 'Generando PDF...' : 'Expediente completo (PDF)'}
          </Button>
          <Button
            variant="outline"
            onClick={() => generarExpediente('excel')}
            disabled={generandoExpediente !== null}
            className="gap-2"
            title="Toda la información de la actividad en Excel: una hoja por tema, con filtros y totales"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {generandoExpediente === 'excel' ? 'Generando Excel...' : 'Expediente completo (Excel)'}
          </Button>
          <Button onClick={handleAbrirExport} className="gap-2">
            <FileDown className="h-4 w-4" />
            Exportar Datos
          </Button>
        </div>
      </div>

      {/* KPIs Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Participantes */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{kpis.totalParticipantes}</p>
                <p className="text-xs text-muted-foreground">Participantes</p>
              </div>
            </div>
            <div className="mt-2 flex gap-2 text-xs">
              <Badge variant="outline">{kpis.totalScouts} scouts</Badge>
              {kpis.totalExternos > 0 && <Badge variant="outline">{kpis.totalExternos} externos</Badge>}
              <Badge variant="outline">{kpis.staff} staff</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Recaudación */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Wallet className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{formatMonto(kpis.montoPagado)}</p>
                <p className="text-xs text-muted-foreground">Recaudado</p>
              </div>
            </div>
            <div className="mt-2">
              <div className="flex justify-between text-xs mb-1">
                <span>{kpis.porcentajeRecaudacion}% del total</span>
                <span>de {formatMonto(kpis.montoTotal)}</span>
              </div>
              <Progress value={kpis.porcentajeRecaudacion} className="h-2" />
            </div>
          </CardContent>
        </Card>

        {/* Autorizaciones */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{kpis.conAutorizacion}</p>
                <p className="text-xs text-muted-foreground">Autorizaciones</p>
              </div>
            </div>
            <div className="mt-2">
              <div className="flex justify-between text-xs mb-1">
                <span>{kpis.porcentajeAutorizacion}% aprobadas</span>
                <span>{kpis.totalScouts - kpis.conAutorizacion} pendientes</span>
              </div>
              <Progress value={kpis.porcentajeAutorizacion} className="h-2" />
            </div>
          </CardContent>
        </Card>

        {/* Inventario */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Package className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{kpis.inventarioTotal}</p>
                <p className="text-xs text-muted-foreground">Items Inventario</p>
              </div>
            </div>
            <div className="mt-2 flex gap-2 text-xs">
              <Badge variant="outline">{kpis.inventarioPrestado} prestados</Badge>
              <Badge variant="outline" className="text-orange-600">{kpis.inventarioPorDevolver} por devolver</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Estadísticas detalladas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Resumen Financiero */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Resumen Financiero
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Cuotas esperadas (scouts y externos)</span>
              <span className="font-medium tabular-nums">{formatMonto(kpis.montoTotal)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Cuotas recaudadas</span>
              <span className="font-medium text-green-600 tabular-nums">{formatMonto(kpis.montoPagado)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Cuotas pendientes</span>
              <span className="font-medium text-orange-600 tabular-nums">{formatMonto(Math.max(kpis.montoTotal - kpis.montoPagado, 0))}</span>
            </div>
            {kpis.capital > 0 && (
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-muted-foreground">Capital (adelantos, préstamos, donaciones…)</span>
                <span className="font-medium text-green-600 tabular-nums">{formatMonto(kpis.capital)}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Total gastado</span>
              <span className="font-medium tabular-nums">{formatMonto(kpis.gastadoTotal)}</span>
            </div>
            {kpis.devoluciones > 0 && (
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-muted-foreground">Devuelto de adelantos y préstamos</span>
                <span className="font-medium tabular-nums">{formatMonto(kpis.devoluciones)}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between items-center py-2 text-lg font-semibold">
              <span>Saldo en caja</span>
              <span className={`tabular-nums ${kpis.saldo >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatMonto(kpis.saldo)}
              </span>
            </div>
            {kpis.porDevolver > 0 && (
              <p className="text-sm text-amber-700">Por devolver: {formatMonto(kpis.porDevolver)}</p>
            )}
            {caja && caja.restringido.por_aplicar > 0 && (
              <p className="text-sm text-muted-foreground tabular-nums">
                Comprometido en donaciones con destino: {formatMonto(caja.restringido.por_aplicar)} · disponible libre:{' '}
                <span className={caja.restringido.disponible_libre < 0 ? 'text-red-600 font-medium' : ''}>
                  {formatMonto(caja.restringido.disponible_libre)}
                </span>
              </p>
            )}
            {caja && (
              <div className="rounded-md border p-3 space-y-1.5">
                <p className="text-sm font-medium">Costo real de la actividad</p>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Desembolso (gastos pagados)</span>
                  <span className="tabular-nums">{formatMonto(caja.costo_real.desembolso)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Aportes en especie (donados o prestados)</span>
                  <span className="tabular-nums">{formatMonto(caja.costo_real.especie)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold border-t pt-1.5">
                  <span>Costo real</span>
                  <span className="tabular-nums">{formatMonto(caja.costo_real.total)}</span>
                </div>
                {caja.costo_real.por_participante !== null && (
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatMonto(caja.costo_real.por_participante)} por participante ({caja.costo_real.participantes})
                  </p>
                )}
                {caja.costo_real.aportes_sin_valorizar > 0 && (
                  <p className="text-xs text-amber-700">
                    {caja.costo_real.aportes_sin_valorizar} aporte(s) sin valorizar (Finanzas › Costo real).
                  </p>
                )}
              </div>
            )}
            {!caja && (
              <p className="text-xs text-amber-700" role="note">
                Sin acceso a la caja de la actividad: el saldo no incluye capital ni devoluciones.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              El reporte financiero completo en PDF está en el módulo Reportes › Finanzas de Actividad (Aire Libre).
            </p>
          </CardContent>
        </Card>

        {/* Programa y Logística */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Programa y Logística
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Días de programa</span>
              <span className="font-medium">{kpis.diasPrograma}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Bloques de actividades</span>
              <span className="font-medium">{kpis.bloquesPrograma}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Staff asignado</span>
              <span className="font-medium">{kpis.staff}</span>
            </div>
            <Separator />
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Items inventario propios</span>
              <span className="font-medium">{kpis.inventarioTotal - kpis.inventarioPrestado}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Items prestados</span>
              <span className="font-medium">{kpis.inventarioPrestado}</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-muted-foreground">Pendientes de devolver</span>
              <span className="font-medium text-orange-600">{kpis.inventarioPorDevolver}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Participantes por tipo */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5" />
            Distribución de Participantes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Por patrulla */}
            <div>
              <h4 className="font-medium mb-3">Por Patrulla</h4>
              <ul className="space-y-2 max-h-56 overflow-y-auto" aria-label="Participantes por patrulla">
                {distribucion.map((f) => (
                  <li key={`${f.grupo}-${f.nombre}`} className="flex justify-between items-center gap-2">
                    <span className="min-w-0">
                      <span className="block text-sm truncate">{f.nombre}</span>
                      {f.grupo && <span className="block text-xs text-muted-foreground truncate">{f.grupo}</span>}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {f.scouts > 0 && f.externos > 0 && (
                        <span className="text-xs text-muted-foreground">{f.scouts} scouts · {f.externos} externos</span>
                      )}
                      <Badge variant="outline" aria-label={`${f.scouts + f.externos} participantes`}>{f.scouts + f.externos}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Por estado de autorización */}
            <div>
              <h4 className="font-medium mb-3">Por Estado de Autorización</h4>
              <p className="text-xs text-muted-foreground mb-2">Solo scouts del grupo (el Anexo 4 no aplica a externos).</p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {Object.entries(
                  (actividad.participantes || []).reduce((acc: Record<string, number>, p) => {
                    const estado = p.estado_autorizacion || 'PENDIENTE';
                    acc[estado] = (acc[estado] || 0) + 1;
                    return acc;
                  }, {})
                ).map(([estado, count]) => (
                  <div key={estado} className="flex justify-between items-center">
                    <span className="text-sm truncate">{estado}</span>
                    <Badge variant="outline">{count}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Anexos oficiales (ASP) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileDown className="h-5 w-5" />
            Anexos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-sm space-y-1.5">
            <Label>Anexo 1 dirigido a (Aprobador)</Label>
            <Select value={aprobadorId} onValueChange={setAprobadorId}>
              <SelectTrigger>
                <SelectValue
                  placeholder={aprobadores.length ? 'Selecciona un aprobador' : 'No hay Aprobadores registrados'}
                />
              </SelectTrigger>
              <SelectContent>
                {aprobadores.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.nombre_completo} — {r.cargo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-3">
            {ANEXOS_AIRE_LIBRE.map((anexo) => (
              <Button
                key={anexo.id}
                variant="outline"
                disabled={generandoAnexoId !== null}
                onClick={() => generarAnexo(anexo)}
              >
                <Download className="h-4 w-4 mr-2" />
                {generandoAnexoId === anexo.id ? 'Generando...' : anexo.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Dialog de Exportación */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileDown className="h-5 w-5" />
              Exportar Datos
            </DialogTitle>
            <DialogDescription>
              Selecciona el tipo de reporte, formato y campos a incluir
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Tipo de reporte */}
            <div className="space-y-2">
              <Label>Tipo de Reporte</Label>
              <Select value={tipoReporte} onValueChange={setTipoReporte}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_REPORTE.map(tipo => (
                    <SelectItem key={tipo.id} value={tipo.id}>
                      {tipo.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Formato */}
            <div className="space-y-2">
              <Label>Formato de Exportación</Label>
              <div className="flex gap-4">
                <div 
                  className={`flex-1 p-4 border rounded-lg cursor-pointer transition-colors ${
                    formatoExport === 'pdf' ? 'border-blue-500 bg-blue-50' : 'hover:bg-muted/50'
                  }`}
                  onClick={() => setFormatoExport('pdf')}
                >
                  <div className="flex items-center gap-3">
                    <FileDown className="h-8 w-8 text-red-500" />
                    <div>
                      <p className="font-medium">PDF</p>
                      <p className="text-xs text-muted-foreground">Documento portable</p>
                    </div>
                  </div>
                </div>
                <div 
                  className={`flex-1 p-4 border rounded-lg cursor-pointer transition-colors ${
                    formatoExport === 'excel' ? 'border-blue-500 bg-blue-50' : 'hover:bg-muted/50'
                  }`}
                  onClick={() => setFormatoExport('excel')}
                >
                  <div className="flex items-center gap-3">
                    <FileSpreadsheet className="h-8 w-8 text-green-500" />
                    <div>
                      <p className="font-medium">Excel</p>
                      <p className="text-xs text-muted-foreground">Hoja de cálculo</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Campos a incluir */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Campos a Incluir</Label>
                <div className="flex gap-2">
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={seleccionarTodos}
                  >
                    Todos
                  </Button>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={deseleccionarTodos}
                  >
                    Ninguno
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 border rounded-lg">
                {CAMPOS_REPORTE[tipoReporte]?.map(campo => (
                  <div key={campo.id} className="flex items-center gap-2">
                    <Checkbox
                      id={campo.id}
                      checked={camposSeleccionados.includes(campo.id)}
                      onCheckedChange={() => toggleCampo(campo.id)}
                    />
                    <Label htmlFor={campo.id} className="text-sm cursor-pointer">
                      {campo.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExportDialog(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={handleExportar} 
              disabled={exportando || camposSeleccionados.length === 0}
            >
              {exportando ? 'Exportando...' : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Exportar {formatoExport.toUpperCase()}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ReportesTab;
