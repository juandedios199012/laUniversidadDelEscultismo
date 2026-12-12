/**
 * Componente: Tab de Logística
 * Gestiona los recursos transversales: mesas, toldos, carpas, equipos de cocina, etc.
 * Stack: React Hook Form + Zod + Shadcn/ui
 */

import React, { useState, useEffect, useCallback } from 'react';
import { formatMonto } from '@/utils/formatoMoneda';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus,
  Trash2,
  Edit,
  Package,
  Loader2,
  AlertTriangle,
  Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { toast } from 'sonner';
import {
  ActividadesExteriorService,
  ItemLogistica,
  UNIDADES_MEDIDA,
  ESTADOS_LOGISTICA,
} from '@/services/actividadesExteriorService';
import { CategoriasItemService, opcionesConActual, type CategoriaItem } from '@/services/rubrosService';
import { cobraPorDia, costoItem, requierePrecio } from '@/utils/modalidadesObtencion';
import { ModalidadesService, modalidadDe, type Modalidad } from '@/services/modalidadesService';
import RegistrarCompraItemDialog from '../dialogs/RegistrarCompraItemDialog';

// Schema de validación
const logisticaSchema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  categoria: z.string().min(1, 'Selecciona una categoría'),
  unidad: z.string().min(1, 'Selecciona una unidad'),
  cantidad: z.number().min(0.01, 'Cantidad mínima 0.01'),
  precio_unitario: z.number().min(0, 'Precio mínimo 0'),
  tipo_costo: z.string(),
  dias_alquiler: z.number().min(1),
  descripcion: z.string().optional(),
  proveedor_nombre: z.string().optional(),
  proveedor_contacto: z.string().optional(),
  fecha_necesaria: z.string().optional(),
  fecha_devolucion: z.string().optional(),
  es_critico: z.boolean(),
  notas: z.string().optional(),
});

type LogisticaFormData = z.infer<typeof logisticaSchema>;

interface LogisticaTabProps {
  actividadId: string;
  readonly?: boolean;
  onTotalChange?: (total: number) => void;
  /** Tras guardar: compras, donaciones y estados de compra mueven la caja. */
  onDineroCambio?: () => void;
}

const LogisticaTab: React.FC<LogisticaTabProps> = ({
  actividadId,
  readonly = false,
  onTotalChange,
  onDineroCambio,
}) => {
  const [items, setItems] = useState<ItemLogistica[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [itemEditar, setItemEditar] = useState<ItemLogistica | null>(null);
  const [itemParaCompra, setItemParaCompra] = useState<ItemLogistica | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  // Categorías configurables (Configuración > Categorías de Ítems > Logística)
  const [categorias, setCategorias] = useState<CategoriaItem[]>([]);

  useEffect(() => {
    CategoriasItemService.listar('LOGISTICA')
      .then(setCategorias)
      .catch(() => toast.error('No se pudieron cargar las categorías de logística'));
  }, []);

  // Modalidades configurables (Configuración > Modalidades); su cobro define precio/días
  const [modalidades, setModalidades] = useState<Modalidad[]>([]);
  useEffect(() => {
    ModalidadesService.listar('LOGISTICA')
      .then(setModalidades)
      .catch(() => toast.error('No se pudieron cargar las modalidades'));
  }, []);
  const cobroDe = (codigo?: string | null) => modalidadDe(modalidades, codigo)?.cobro;
  const infoCategoria = (codigo: string) => categorias.find((c) => c.codigo === codigo);

  // Form
  const form = useForm<LogisticaFormData>({
    resolver: zodResolver(logisticaSchema),
    defaultValues: {
      nombre: '',
      categoria: 'EQUIPAMIENTO',
      unidad: 'unidad',
      cantidad: 1,
      precio_unitario: 0,
      tipo_costo: 'COMPRA',
      dias_alquiler: 1,
      descripcion: '',
      proveedor_nombre: '',
      proveedor_contacto: '',
      fecha_necesaria: '',
      fecha_devolucion: '',
      es_critico: false,
      notas: '',
    },
    mode: 'onBlur',
  });

  // Cargar items
  const cargarItems = useCallback(async () => {
    try {
      setLoading(true);
      const data = await ActividadesExteriorService.listarLogistica(actividadId);
      setItems(data);
      
      const total = data.reduce((sum, i) => sum + (i.costo_total_alquiler || i.subtotal || 0), 0);
      onTotalChange?.(total);

      // Expandir categorías con items
      const categorias = new Set(data.map(i => i.categoria));
      setExpandedCategories(categorias);
    } catch (error) {
      console.error('Error cargando logística:', error);
      toast.error('Error al cargar logística');
    } finally {
      setLoading(false);
    }
  }, [actividadId, onTotalChange]);

  // Recarga la lista y avisa al padre (KPIs de caja de la actividad)
  const recargarTrasCambio = () => {
    cargarItems();
    onDineroCambio?.();
  };

  useEffect(() => {
    cargarItems();
  }, [cargarItems]);

  // Abrir dialog para editar
  const handleEditar = (item: ItemLogistica) => {
    setItemEditar(item);
    form.reset({
      nombre: item.nombre,
      categoria: item.categoria,
      unidad: item.unidad,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
      tipo_costo: item.tipo_costo,
      dias_alquiler: item.dias_alquiler || 1,
      descripcion: item.descripcion || '',
      proveedor_nombre: item.proveedor_nombre || '',
      proveedor_contacto: item.proveedor_contacto || '',
      fecha_necesaria: item.fecha_necesaria || '',
      fecha_devolucion: item.fecha_devolucion || '',
      es_critico: item.es_critico || false,
      notas: item.notas || '',
    });
    setShowAddDialog(true);
  };

  // Agregar o actualizar item
  const handleSubmit = async (data: LogisticaFormData) => {
    try {
      setSaving(true);
      
      const itemData = {
        nombre: data.nombre,
        categoria: data.categoria as any,
        unidad: data.unidad,
        cantidad: data.cantidad,
        // Préstamo / Inventario / Donación no cuestan: no se guarda un precio oculto
        precio_unitario: requierePrecio(cobroDe(data.tipo_costo)) ? data.precio_unitario : 0,
        tipo_costo: data.tipo_costo,
        dias_alquiler: cobraPorDia(cobroDe(data.tipo_costo)) ? data.dias_alquiler : 1,
        descripcion: data.descripcion,
        proveedor_nombre: data.proveedor_nombre,
        proveedor_contacto: data.proveedor_contacto,
        fecha_necesaria: data.fecha_necesaria || undefined,
        fecha_devolucion: data.fecha_devolucion || undefined,
        es_critico: data.es_critico,
        notas: data.notas,
      };
      
      if (itemEditar) {
        // Actualizar
        await ActividadesExteriorService.actualizarLogistica(itemEditar.id, itemData);
        toast.success('Item actualizado');
      } else {
        // Crear nuevo
        await ActividadesExteriorService.agregarLogistica(actividadId, itemData);
        toast.success('Item de logística agregado');
      }
      
      form.reset();
      setItemEditar(null);
      setShowAddDialog(false);
      recargarTrasCambio();
    } catch (error: any) {
      toast.error(error.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  // Cambiar estado
  const handleCambiarEstado = async (itemId: string, nuevoEstado: string) => {
    try {
      await ActividadesExteriorService.actualizarLogistica(itemId, {
        estado: nuevoEstado as any,
      });
      toast.success('Estado actualizado');
      recargarTrasCambio();
    } catch (error: any) {
      toast.error(error.message || 'Error al actualizar');
    }
  };

  // Eliminar
  const handleEliminar = async (itemId: string) => {
    if (!confirm('¿Eliminar este item de logística?')) return;
    try {
      await ActividadesExteriorService.eliminarLogistica(itemId);
      toast.success('Item eliminado');
      recargarTrasCambio();
    } catch (error: any) {
      toast.error(error.message || 'Error al eliminar');
    }
  };

  // Toggle categoría expandida
  const toggleCategoria = (categoria: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoria)) {
      newExpanded.delete(categoria);
    } else {
      newExpanded.add(categoria);
    }
    setExpandedCategories(newExpanded);
  };

  // Agrupar por categoría
  const itemsPorCategoria = items.reduce((acc, item) => {
    if (!acc[item.categoria]) {
      acc[item.categoria] = [];
    }
    acc[item.categoria].push(item);
    return acc;
  }, {} as Record<string, ItemLogistica[]>);

  // Calcular totales
  // Estimado: lo planificado. Gastado: precio real si se registró; si el ítem ya está
  // confirmado sin precio real se asume el estimado (igual que v_presupuesto_vs_real_actividad).
  const ESTADOS_PAGADOS = ['CONFIRMADO', 'EN_LUGAR', 'DEVUELTO'];
  const estimadoItem = (i: ItemLogistica) => i.costo_total_alquiler || i.subtotal || 0;
  const gastadoItem = (i: ItemLogistica) =>
    i.subtotal_real != null ? i.subtotal_real : ESTADOS_PAGADOS.includes(i.estado) ? estimadoItem(i) : 0;
  const totalPresupuestado = items.reduce((sum, i) => sum + estimadoItem(i), 0);
  const totalGastado = items.reduce((sum, i) => sum + gastadoItem(i), 0);
  const itemsPagados = items.filter(i => ESTADOS_PAGADOS.includes(i.estado));
  const totalEstimadoPagados = itemsPagados.reduce((sum, i) => sum + estimadoItem(i), 0);
  // Diferencia solo sobre lo ya pagado (lo pendiente no es ahorro)
  const diferenciaGastado = totalGastado - totalEstimadoPagados;
  const itemsCriticos = items.filter(i => i.es_critico);


  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Logística
          </CardTitle>
          <CardDescription>
            Equipamiento transversal: mesas, toldos, carpas, equipos de cocina, etc.
          </CardDescription>
        </div>
        {!readonly && (
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Item
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">Total Items</p>
            <p className="text-2xl font-bold">{items.length}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">Presupuesto</p>
            <p className="text-2xl font-bold text-green-600">{formatMonto(totalPresupuestado)}</p>
            {itemsPagados.length > 0 && (
              <p className={`text-xs ${diferenciaGastado > 0 ? 'text-red-600' : diferenciaGastado < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                Gastado: {formatMonto(totalGastado)}
              </p>
            )}
          </div>
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">Confirmados</p>
            <p className="text-2xl font-bold text-blue-600">{itemsPagados.length}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              Críticos
            </p>
            <p className="text-2xl font-bold text-red-600">{itemsCriticos.length}</p>
          </div>
        </div>

        {/* Lista agrupada por categoría */}
        {items.length === 0 ? (
          <div className="text-center py-12 border rounded-lg bg-muted/30">
            <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Sin equipamiento registrado</h3>
            <p className="text-muted-foreground mb-4">
              Agrega los recursos necesarios para la actividad
            </p>
            {!readonly && (
              <Button onClick={() => setShowAddDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Agregar Primer Item
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(itemsPorCategoria).map(([categoria, itemsCat]) => {
              const categoriaInfo = infoCategoria(categoria);
              const totalCategoria = itemsCat.reduce((sum, i) => sum + estimadoItem(i), 0);
              const gastadoCategoria = itemsCat.reduce((sum, i) => sum + gastadoItem(i), 0);
              const pagadosCat = itemsCat.filter(i => ESTADOS_PAGADOS.includes(i.estado));
              const isExpanded = expandedCategories.has(categoria);

              return (
                <Collapsible
                  key={categoria}
                  open={isExpanded}
                  onOpenChange={() => toggleCategoria(categoria)}
                >
                  <div className="border rounded-lg overflow-hidden">
                    <CollapsibleTrigger asChild>
                      <div className="flex items-center justify-between p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-lg" aria-hidden="true">{categoriaInfo?.icono || '📦'}</span>
                          <div>
                            <h4 className="font-medium">
                              {categoriaInfo?.descripcion || categoria}
                              {categoriaInfo?.rubro_nombre && (
                                <span className="ml-2 text-xs font-normal text-muted-foreground">· {categoriaInfo.rubro_nombre}</span>
                              )}
                            </h4>
                            <p className="text-sm text-muted-foreground">
                              {itemsCat.length} items • {formatMonto(totalCategoria)}
                              {pagadosCat.length > 0 && ` • Gastado ${formatMonto(gastadoCategoria)}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {itemsCat.some(i => i.es_critico) && (
                            <Badge variant="destructive" className="text-xs">
                              ⚠️ Crítico
                            </Badge>
                          )}
                          <Badge variant="outline">
                            {pagadosCat.length}/{itemsCat.length} ✓
                          </Badge>
                        </div>
                      </div>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/20">
                            <TableHead className="w-[25%]">Item</TableHead>
                            <TableHead className="w-[12%] text-center">Tipo Costo</TableHead>
                            <TableHead className="w-[12%] text-right">Cantidad</TableHead>
                            <TableHead className="w-[12%] text-right">P. Unit.</TableHead>
                            <TableHead className="w-[12%] text-right">Total</TableHead>
                            <TableHead className="w-[15%] text-center">Estado</TableHead>
                            {!readonly && <TableHead className="w-[80px]"></TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {itemsCat.map((item) => (
                            <TableRow 
                              key={item.id}
                              className={item.es_critico ? 'bg-red-50/50' : ''}
                            >
                              <TableCell>
                                <div className="flex items-start gap-2">
                                  {item.es_critico && (
                                    <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                                  )}
                                  <div>
                                    <span className="font-medium">{item.nombre}</span>
                                    {item.proveedor_nombre && (
                                      <p className="text-xs text-muted-foreground">
                                        📍 {item.proveedor_nombre}
                                        {item.proveedor_contacto && ` • ${item.proveedor_contacto}`}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant="outline" className="text-xs">
                                  {(modalidadDe(modalidades, item.tipo_costo)?.descripcion ?? item.tipo_costo)}
                                  {cobraPorDia(cobroDe(item.tipo_costo)) && item.dias_alquiler > 1 && (
                                    <span className="ml-1">({item.dias_alquiler}d)</span>
                                  )}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                {item.cantidad} {UNIDADES_MEDIDA.find(u => u.value === item.unidad)?.label || item.unidad}
                              </TableCell>
                              <TableCell className="text-right">
                                {formatMonto(item.precio_unitario)}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                {formatMonto(item.costo_total_alquiler || item.subtotal)}
                                {item.subtotal_real != null && (() => {
                                  const dif = item.subtotal_real - (item.costo_total_alquiler || item.subtotal);
                                  return (
                                    <p className={`text-xs font-normal ${dif > 0 ? 'text-red-600' : dif < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                                      Real: {formatMonto(item.subtotal_real)}
                                    </p>
                                  );
                                })()}
                              </TableCell>
                              <TableCell className="text-center">
                                {readonly ? (
                                  <Badge 
                                    variant="outline"
                                    className={`text-${ESTADOS_LOGISTICA.find(e => e.value === item.estado)?.color}-600`}
                                  >
                                    {ESTADOS_LOGISTICA.find(e => e.value === item.estado)?.emoji}{' '}
                                    {ESTADOS_LOGISTICA.find(e => e.value === item.estado)?.label}
                                  </Badge>
                                ) : (
                                  <Select
                                    value={item.estado}
                                    onValueChange={(v) => handleCambiarEstado(item.id, v)}
                                  >
                                    <SelectTrigger className="h-8 w-[120px]">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {ESTADOS_LOGISTICA.map((estado) => (
                                        <SelectItem key={estado.value} value={estado.value}>
                                          {estado.emoji} {estado.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </TableCell>
                              {!readonly && (
                                <TableCell>
                                  <div className="flex gap-1">
                                    {/* Solo lo que se paga: lo propio y los aportes de terceros no tienen compra */}
                                    {requierePrecio(cobroDe(item.tipo_costo)) && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        title="Registrar compra (precio real y comprobante)"
                                        aria-label={`Registrar compra de ${item.nombre}`}
                                        onClick={() => setItemParaCompra(item)}
                                      >
                                        <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                                      </Button>
                                    )}
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      onClick={() => handleEditar(item)}
                                    >
                                      <Edit className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-destructive"
                                      onClick={() => handleEliminar(item.id)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              );
            })}
          </div>
        )}

        {/* Total general */}
        {items.length > 0 && (
          <div className="flex justify-end">
            <div className="bg-primary/10 rounded-lg p-4 text-right space-y-1 min-w-[240px]">
              <p className="text-sm font-medium">Total Logística</p>
              <div className="flex justify-between gap-6 text-sm">
                <span className="text-muted-foreground">Presupuesto</span>
                <span className="font-medium">{formatMonto(totalPresupuestado)}</span>
              </div>
              <div className="flex justify-between gap-6">
                <span className="text-sm text-muted-foreground">Gastado</span>
                <span className="text-2xl font-bold">{formatMonto(totalGastado)}</span>
              </div>
              {diferenciaGastado !== 0 && (
                <div className={`flex justify-between gap-6 text-sm font-medium ${diferenciaGastado > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  <span>{diferenciaGastado > 0 ? 'Sobrecosto' : 'Ahorro'}</span>
                  <span>{formatMonto(Math.abs(diferenciaGastado))}</span>
                </div>
              )}
              {itemsPagados.length < items.length && (
                <p className="text-xs text-muted-foreground">
                  {items.length - itemsPagados.length} ítem(s) aún sin confirmar
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>

      {/* Dialog agregar/editar */}
      <Dialog open={showAddDialog} onOpenChange={(open) => {
        if (!open) {
          form.reset();
          setItemEditar(null);
        }
        setShowAddDialog(open);
      }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              {itemEditar ? 'Editar Item de Logística' : 'Agregar Item de Logística'}
            </DialogTitle>
            <DialogDescription>
              Equipamiento transversal para la actividad
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              {/* Nombre */}
              <FormField
                control={form.control}
                name="nombre"
                render={({ field }) => (
                  <FormItem>
                    <Label>Nombre del Item *</Label>
                    <FormControl>
                      <Input {...field} placeholder="Ej: Carpa iglú 4 personas, Mesa plegable..." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Categoría */}
              <FormField
                control={form.control}
                name="categoria"
                render={({ field }) => (
                  <FormItem>
                    <Label>Categoría *</Label>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {opcionesConActual(categorias, (c) => c.codigo === field.value).map((c) => (
                          <SelectItem key={c.id} value={c.codigo}>
                            {c.icono ? `${c.icono} ` : ''}{c.descripcion}{c.activo ? '' : ' (inactiva)'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Modalidad (¿cómo se consigue?) y días de alquiler */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="tipo_costo"
                  render={({ field }) => (
                    <FormItem>
                      <Label>¿Cómo se consigue?</Label>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {opcionesConActual(modalidades, (m) => m.codigo === field.value).map((m) => (
                            <SelectItem key={m.id} value={m.codigo}>
                              {m.icono ? `${m.icono} ` : ''}{m.descripcion}{m.activo ? '' : ' (inactiva)'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {cobraPorDia(cobroDe(form.watch('tipo_costo'))) && (
                  <FormField
                    control={form.control}
                    name="dias_alquiler"
                    render={({ field }) => (
                      <FormItem>
                        <Label>Días de Alquiler</Label>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              {/* Unidad y Cantidad */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="unidad"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Unidad *</Label>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {UNIDADES_MEDIDA.map((u) => (
                            <SelectItem key={u.value} value={u.value}>
                              {u.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="cantidad"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Cantidad *</Label>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Precio */}
              {requierePrecio(cobroDe(form.watch('tipo_costo'))) && (
                <FormField
                  control={form.control}
                  name="precio_unitario"
                  render={({ field }) => (
                    <FormItem>
                      <Label>
                        {cobraPorDia(cobroDe(form.watch('tipo_costo'))) ? 'Precio por día (S/)' : 'Precio Unitario (S/)'}
                      </Label>
                      <FormControl>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                            S/
                          </span>
                          <Input
                            type="number"
                            step="0.01"
                            className="pl-10"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {/* Subtotal calculado */}
              {requierePrecio(cobroDe(form.watch('tipo_costo'))) && (
                <div className="bg-muted/50 rounded-lg p-3 flex items-center justify-between" aria-live="polite">
                  <span className="text-sm text-muted-foreground">Total:</span>
                  <span className="font-bold text-lg">
                    {formatMonto(costoItem(cobroDe(form.watch('tipo_costo')),
                      form.watch('cantidad'),
                      form.watch('precio_unitario'),
                      form.watch('dias_alquiler'),
                    ))}
                  </span>
                </div>
              )}

              {/* Proveedor */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="proveedor_nombre"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Proveedor/Responsable</Label>
                      <FormControl>
                        <Input {...field} placeholder="Nombre..." />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="proveedor_contacto"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Contacto</Label>
                      <FormControl>
                        <Input {...field} placeholder="Teléfono/Email..." />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Fechas */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fecha_necesaria"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Fecha Necesaria</Label>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="fecha_devolucion"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Fecha Devolución</Label>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Es crítico */}
              <FormField
                control={form.control}
                name="es_critico"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0 border rounded-lg p-3 bg-red-50/50">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div>
                      <Label className="font-medium cursor-pointer flex items-center gap-1">
                        <AlertTriangle className="h-4 w-4 text-red-500" />
                        Es item crítico
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Sin este item no se puede realizar la actividad
                      </p>
                    </div>
                  </FormItem>
                )}
              />

              {/* Notas */}
              <FormField
                control={form.control}
                name="notas"
                render={({ field }) => (
                  <FormItem>
                    <Label>Notas (opcional)</Label>
                    <FormControl>
                      <Textarea {...field} placeholder="Observaciones..." rows={2} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    form.reset();
                    setItemEditar(null);
                    setShowAddDialog(false);
                  }}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Guardando...
                    </>
                  ) : itemEditar ? (
                    <>
                      <Edit className="h-4 w-4 mr-2" />
                      Guardar Cambios
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Agregar
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <RegistrarCompraItemDialog
        open={!!itemParaCompra}
        onOpenChange={(open) => {
          if (!open) setItemParaCompra(null);
        }}
        item={itemParaCompra ? {
          id: itemParaCompra.id,
          nombre: itemParaCompra.nombre,
          unidad: itemParaCompra.unidad,
          cantidad: itemParaCompra.cantidad,
          precio_unitario: itemParaCompra.precio_unitario,
          subtotal: itemParaCompra.costo_total_alquiler || itemParaCompra.subtotal,
          proveedor: itemParaCompra.proveedor_nombre,
        } : null}
        tipoItem="logistica"
        actividadId={actividadId}
        onSuccess={() => {
          setItemParaCompra(null);
          recargarTrasCambio();
        }}
      />
    </Card>
  );
};

export default LogisticaTab;
