import React, { useState } from 'react';
import { getFechaActual } from '@/utils/dateUtils';
import { X, Package, AlertTriangle, Warehouse, Edit2, Smartphone } from 'lucide-react';
import { usePersonasRegistradas } from '../hooks/usePersonasRegistradas';
import { ComboboxUbicaciones } from './ComboboxUbicaciones';
import { InventarioService } from '../../../services/inventarioService';
import type { InventarioItem } from '../../../lib/supabase';

// Valores exactos del ENUM categoria_inventario_enum en la DB (verificado en producción).
type Categoria = 'CAMPING' | 'DEPORTE' | 'COCINA' | 'SEGURIDAD' | 'EDUCATIVO' | 'CEREMONIAL' | 'OTRO';

interface FormData {
  nombre: string;
  descripcion: string;
  categoria: Categoria;
  estadoConservacion: number;
  situacionObservaciones: string;
  ubicacionInicial: string;
  cantidadInicial: number;
  fechaIngreso: string;
  valorUnitario: number;
  visibleMobile: boolean;
}

interface PopUpRegistroProps {
  onClose: () => void;
  onSave: () => void;
  itemToEdit?: InventarioItem;
}

const CATEGORIAS: { value: Categoria; label: string; emoji: string }[] = [
  { value: 'CAMPING',     label: 'Camping / Material Scout', emoji: '⛺' },
  { value: 'CEREMONIAL',  label: 'Ceremonial',               emoji: '🎖️' },
  { value: 'DEPORTE',     label: 'Deportivo',                emoji: '⚽' },
  { value: 'SEGURIDAD',   label: 'Primeros Auxilios',        emoji: '🏥' },
  { value: 'COCINA',      label: 'Cocina / Alimentación',    emoji: '🍳' },
  { value: 'EDUCATIVO',   label: 'Material Educativo',       emoji: '📚' },
  { value: 'OTRO',        label: 'Otro / Administrativo',    emoji: '📋' },
];

const ESTADO_LABELS: Record<number, { label: string; color: string }> = {
  10: { label: 'Perfecto estado', color: 'text-green-600' },
  9: { label: 'Excelente', color: 'text-green-600' },
  8: { label: 'Muy bueno', color: 'text-green-500' },
  7: { label: 'Bueno', color: 'text-lime-600' },
  6: { label: 'Aceptable', color: 'text-yellow-500' },
  5: { label: 'Regular', color: 'text-yellow-600' },
  4: { label: 'Deteriorado', color: 'text-orange-500' },
  3: { label: 'Mal estado', color: 'text-orange-600' },
  2: { label: 'Muy deteriorado', color: 'text-red-500' },
  1: { label: 'Inutilizable', color: 'text-red-600' },
};

export function PopUpRegistro({ onClose, onSave, itemToEdit }: PopUpRegistroProps) {
  const { personas, loading: loadingUbicaciones } = usePersonasRegistradas();
  const modoEdicion = !!itemToEdit;

  const [formData, setFormData] = useState<FormData>({
    nombre:                  itemToEdit?.nombre ?? '',
    descripcion:             itemToEdit?.descripcion ?? '',
    categoria:               (itemToEdit?.categoria?.toUpperCase() as Categoria) ?? 'CAMPING',
    estadoConservacion:      10,
    situacionObservaciones:  itemToEdit?.observaciones ?? '',
    ubicacionInicial:        itemToEdit?.ubicacion ?? '',
    cantidadInicial:         itemToEdit?.cantidad_disponible ?? 1,
    fechaIngreso:            getFechaActual(),
    valorUnitario:           itemToEdit?.valor_unitario ?? 0,
    visibleMobile:           itemToEdit?.visible_mobile ?? false,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requiereObservacion = formData.estadoConservacion < 7;
  const estadoInfo = ESTADO_LABELS[formData.estadoConservacion] || ESTADO_LABELS[5];

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
      return;
    }
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' || name === 'estadoConservacion' || name === 'cantidadInicial' || name === 'valorUnitario'
        ? Number(value)
        : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.nombre.trim()) {
      setError('El nombre del artículo es obligatorio.');
      return;
    }
    if (!modoEdicion && !formData.ubicacionInicial) {
      setError('Debes seleccionar un almacén de destino.');
      return;
    }
    if (requiereObservacion && !formData.situacionObservaciones.trim()) {
      setError('Describe el problema del artículo (puntuación < 7).');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (modoEdicion && itemToEdit) {
        // ---- MODO EDICIÓN ----
        const result = await InventarioService.updateItem(itemToEdit.id, {
          nombre:              formData.nombre.trim(),
          descripcion:         formData.descripcion.trim() || undefined,
          categoria:           formData.categoria,
          cantidad_disponible: formData.cantidadInicial,
          valor_unitario:      formData.valorUnitario,
          ubicacion:           formData.ubicacionInicial || itemToEdit.ubicacion,
          observaciones:
            formData.situacionObservaciones.trim() ||
            `Estado de conservación: ${formData.estadoConservacion}/10`,
          visible_mobile:      formData.visibleMobile,
        });
        if (!result.success) throw new Error(result.error || 'Error al actualizar');
      } else {
        // ---- MODO CREACIÓN ----
        const result = await InventarioService.createItem({
          nombre:       formData.nombre.trim(),
          descripcion:  formData.descripcion.trim() || undefined,
          categoria:    formData.categoria,
          cantidad:     formData.cantidadInicial,
          ubicacion:    formData.ubicacionInicial,
          costo:        formData.valorUnitario,
          situacion_observaciones:
            formData.situacionObservaciones.trim() ||
            `Estado de conservación: ${formData.estadoConservacion}/10`,
          fecha_ingreso: formData.fechaIngreso,
          visible_mobile: formData.visibleMobile,
        });
        if (!result.success) throw new Error(result.error || 'Error al registrar el material');
      }

      onSave();
      onClose();
    } catch (err) {
      console.error('❌ Error al guardar item:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido al guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="popup-registro-title"
    >
      <form
        onSubmit={handleSubmit}
        onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
        className="bg-white text-gray-800 rounded-xl max-w-lg w-full shadow-2xl max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              {modoEdicion ? <Edit2 className="w-5 h-5 text-blue-600" /> : <Package className="w-5 h-5 text-blue-600" />}
            </div>
            <h2 id="popup-registro-title" className="text-lg font-bold text-gray-900">
              {modoEdicion ? 'Editar Material' : 'Registrar Nuevo Material'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 p-5 space-y-4">

          {/* Error general */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start gap-2 text-sm">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* DATOS BÁSICOS */}
          <fieldset className="border border-gray-200 p-4 rounded-lg">
            <legend className="text-xs font-semibold px-2 text-gray-500 uppercase tracking-wide">
              Información General
            </legend>

            <div className="mb-3">
              <label className="block text-sm font-medium mb-1" htmlFor="nombre">
                Nombre del Artículo <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="nombre"
                name="nombre"
                required
                value={formData.nombre}
                onChange={handleChange}
                className="w-full border border-gray-300 p-2 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                placeholder="Ej: Carpa de 4 personas"
              />
            </div>

            <div className="mb-3">
              <label className="block text-sm font-medium mb-1" htmlFor="categoria">
                Categoría <span className="text-red-500">*</span>
              </label>
              <select
                id="categoria"
                name="categoria"
                required
                value={formData.categoria}
                onChange={handleChange}
                className="w-full border border-gray-300 p-2 rounded-md bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {CATEGORIAS.map(c => (
                  <option key={c.value} value={c.value}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="descripcion">
                Descripción
              </label>
              <textarea
                id="descripcion"
                name="descripcion"
                rows={2}
                value={formData.descripcion}
                onChange={handleChange}
                className="w-full border border-gray-300 p-2 rounded-md text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                placeholder="Marca, color, características especiales..."
              />
            </div>

            <label className="mt-3 flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="visibleMobile"
                checked={formData.visibleMobile}
                onChange={handleChange}
                className="mt-0.5 w-4 h-4 accent-blue-600"
              />
              <span className="text-sm text-gray-700">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Smartphone className="w-3.5 h-3.5 text-gray-400" /> Mostrar en mobile
                </span>
                <br />
                <span className="text-xs text-gray-400">
                  Aparecerá en el selector de salida rápida del app. Actívalo solo para lo que
                  se entrega seguido (insignias, parches, obsequios), no para material general.
                </span>
              </span>
            </label>
          </fieldset>

          {/* ESTADO DE CONSERVACIÓN */}
          <fieldset className="border border-gray-200 p-4 rounded-lg bg-slate-50">
            <legend className="text-xs font-semibold px-2 text-gray-500 uppercase tracking-wide">
              Estado Físico
            </legend>

            <div className="mb-2">
              <label className="block text-sm font-medium mb-2" htmlFor="estadoConservacion">
                Puntuación:{' '}
                <span className={`font-bold ${estadoInfo.color}`}>
                  {formData.estadoConservacion}/10 — {estadoInfo.label}
                </span>
              </label>
              <input
                type="range"
                id="estadoConservacion"
                name="estadoConservacion"
                min="1"
                max="10"
                value={formData.estadoConservacion}
                onChange={handleChange}
                className="w-full accent-blue-600"
              />
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>Inutilizable</span>
                <span>Perfecto estado</span>
              </div>
            </div>

            {requiereObservacion && (
              <div className="mt-3">
                <label
                  className="block text-sm font-medium text-amber-800 mb-1"
                  htmlFor="situacionObservaciones"
                >
                  ¿Cuál es el problema? <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="situacionObservaciones"
                  name="situacionObservaciones"
                  required={requiereObservacion}
                  rows={2}
                  value={formData.situacionObservaciones}
                  onChange={handleChange}
                  className="w-full border border-amber-300 p-2 rounded-md text-sm bg-amber-50 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
                  placeholder="Ej: Varilla rota, tela desgastada en la entrada..."
                />
              </div>
            )}
          </fieldset>

          {/* INVENTARIO INICIAL (KARDEX) — solo en modo creación */}
          {!modoEdicion && (
          <fieldset className="border border-gray-200 p-4 rounded-lg">
            <legend className="text-xs font-semibold px-2 text-gray-500 uppercase tracking-wide flex items-center gap-1">
              <Warehouse className="w-3 h-3" /> Balance Inicial (Kardex)
            </legend>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="cantidadInicial">
                  Cantidad <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  id="cantidadInicial"
                  name="cantidadInicial"
                  min="1"
                  required
                  value={formData.cantidadInicial}
                  onChange={handleChange}
                  className="w-full border border-gray-300 p-2 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="fechaIngreso">
                  Fecha de Ingreso
                </label>
                <input
                  type="date"
                  id="fechaIngreso"
                  name="fechaIngreso"
                  value={formData.fechaIngreso}
                  onChange={handleChange}
                  className="w-full border border-gray-300 p-2 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="block text-sm font-medium mb-1">
                Custodiado por <span className="text-red-500">*</span>
              </label>
              <ComboboxUbicaciones
                ubicaciones={personas}
                loading={loadingUbicaciones}
                value={formData.ubicacionInicial}
                onChange={(nombre) =>
                  setFormData(prev => ({ ...prev, ubicacionInicial: nombre }))
                }
                placeholder="Buscar scout, dirigente o comité..."
                required
              />
              <input
                type="text"
                required
                value={formData.ubicacionInicial}
                onChange={() => {}}
                className="sr-only"
                aria-hidden="true"
                tabIndex={-1}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="valorUnitario">
                Valor Unitario (S/.)
              </label>
              <input
                type="number"
                id="valorUnitario"
                name="valorUnitario"
                min="0"
                step="0.01"
                value={formData.valorUnitario}
                onChange={handleChange}
                className="w-full border border-gray-300 p-2 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                placeholder="0.00"
              />
            </div>
          </fieldset>
          )}

          {/* CANTIDAD, CUSTODIO Y VALOR — solo en modo edición */}
          {modoEdicion && (
          <fieldset className="border border-gray-200 p-4 rounded-lg">
            <legend className="text-xs font-semibold px-2 text-gray-500 uppercase tracking-wide">
              Cantidad, Ubicación y Valor
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="cantidadInicial">
                  Cantidad <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  id="cantidadInicial"
                  name="cantidadInicial"
                  min="0"
                  required
                  value={formData.cantidadInicial}
                  onChange={handleChange}
                  className="w-full border border-gray-300 p-2 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="valorUnitario">
                  Valor Unitario (S/.)
                </label>
                <input
                  type="number"
                  id="valorUnitario"
                  name="valorUnitario"
                  min="0"
                  step="0.01"
                  value={formData.valorUnitario}
                  onChange={handleChange}
                  className="w-full border border-gray-300 p-2 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  placeholder="0.00"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium mb-1">Custodiado por</label>
                <ComboboxUbicaciones
                  ubicaciones={personas}
                  loading={loadingUbicaciones}
                  value={formData.ubicacionInicial}
                  onChange={(nombre) =>
                    setFormData(prev => ({ ...prev, ubicacionInicial: nombre }))
                  }
                  placeholder="Buscar scout, dirigente o comité..."
                />
              </div>
            </div>
          </fieldset>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-5 border-t bg-gray-50 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 transition font-medium"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {saving ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Guardando...
              </>
            ) : modoEdicion ? (
              <><Edit2 className="w-4 h-4" /> Actualizar Material</>
            ) : (
              'Guardar e Iniciar Kardex'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
