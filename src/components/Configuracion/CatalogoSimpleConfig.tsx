/**
 * Pantalla genérica de Configuración para catálogos: descripción + activo,
 * ícono opcional y CAMPOS EXTRA declarativos (selector o casillas).
 *
 * Cada catálogo es una configuración de este componente (DRY): Tipos de
 * Actividad, Rubros, Categorías de Ítems, Orígenes de ingreso, Modalidades…
 * Un catálogo nuevo solo declara sus textos, sus campos y sus 3 funciones
 * (listar, guardar, eliminar): el componente no conoce su dominio (OCP).
 *
 * Accesibilidad: diálogos con foco atrapado y Escape (Radix), etiquetas
 * asociadas a cada campo, botones de ícono con nombre accesible y avisos
 * anunciados (role="status"/"alert").
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Edit2, Plus, Trash2, X, type LucideIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface ItemCatalogo {
  id: string;
  descripcion: string;
  activo: boolean;
  total_uso?: number;
  icono?: string | null;
}

export interface OpcionCampo {
  value: string;
  label: string;
  /** Opciones inactivas solo se muestran si ya son el valor actual. */
  activo?: boolean;
}

export type ValorCampo = string | string[];
export type ValoresCampos = Record<string, ValorCampo>;

/** Campo extra de un catálogo (declarativo). */
export interface CampoCatalogo<T extends ItemCatalogo> {
  clave: string;
  etiqueta: string;
  /** select = una opción · casillas = varias */
  tipo: 'select' | 'casillas';
  /** Opciones fijas o cargadas (p. ej. los rubros). */
  opciones: OpcionCampo[] | (() => Promise<OpcionCampo[]>);
  obligatorio?: boolean;
  /** Valor al editar el item (o por defecto al crear, con item = null). */
  valor: (item: T | null) => ValorCampo;
  /** Texto de la columna en la tabla (sin esto, no hay columna). */
  columna?: (item: T) => string;
  /** Mostrar solo según los demás valores (p. ej. categoría si es INGRESO). */
  visible?: (valores: ValoresCampos) => boolean;
  /** No editable (p. ej. el comportamiento de algo que ya está en uso). */
  bloqueado?: (item: T | null) => boolean;
  ayuda?: string;
}

export interface DatosGuardar {
  id: string | null;
  descripcion: string;
  activo: boolean;
  icono?: string | null;
  /** Valores de los campos extra (solo los visibles). */
  campos: ValoresCampos;
}

export interface ResultadoOperacion {
  success: boolean;
  message?: string;
  error?: string;
}

export interface CatalogoSimpleProps<T extends ItemCatalogo> {
  titulo: string;
  descripcion: string;
  Icono: LucideIcon;
  /** Nombre de UN elemento en minúscula, p. ej. "rubro". */
  nombreItem: string;
  femenino?: boolean;
  placeholder: string;
  ayudaActivo: string;
  conIcono?: boolean;
  campos?: CampoCatalogo<T>[];
  listar: () => Promise<T[]>;
  guardar: (datos: DatosGuardar) => Promise<ResultadoOperacion>;
  eliminar: (id: string) => Promise<ResultadoOperacion>;
}

const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const vacio = (v: ValorCampo | undefined) => (Array.isArray(v) ? v.length === 0 : !v);

// ---------------------------------------------------------------------------
// Diálogo crear / editar
// ---------------------------------------------------------------------------
interface EditorProps<T extends ItemCatalogo> {
  item: T | null;
  abierto: boolean;
  config: CatalogoSimpleProps<T>;
  opciones: Record<string, OpcionCampo[]>;
  onCerrar: () => void;
  onGuardado: (mensaje: string) => void;
}

function EditorItem<T extends ItemCatalogo>({ item, abierto, config, opciones, onCerrar, onGuardado }: EditorProps<T>) {
  const campos = config.campos ?? [];
  const [descripcion, setDescripcion] = useState('');
  const [icono, setIcono] = useState('');
  const [activo, setActivo] = useState(true);
  const [valores, setValores] = useState<ValoresCampos>({});
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const esEdicion = !!item;
  const nuevo = config.femenino ? 'Nueva' : 'Nuevo';

  useEffect(() => {
    if (!abierto) return;
    setDescripcion(item?.descripcion ?? '');
    setIcono(item?.icono ?? '');
    setActivo(item?.activo ?? true);
    setValores(Object.fromEntries(campos.map((c) => [c.clave, c.valor(item)])));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, item]);

  const visibles = campos.filter((c) => !c.visible || c.visible(valores));

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (descripcion.trim().length < 2) return setError('La descripción debe tener al menos 2 caracteres');
    const falta = visibles.find((c) => c.obligatorio && vacio(valores[c.clave]));
    if (falta) return setError(`Completa "${falta.etiqueta}"`);

    setGuardando(true);
    setError(null);
    try {
      const r = await config.guardar({
        id: item?.id ?? null,
        descripcion: descripcion.trim(),
        activo,
        ...(config.conIcono ? { icono: icono.trim() } : {}),
        campos: Object.fromEntries(visibles.map((c) => [c.clave, valores[c.clave]])),
      });
      if (!r.success) throw new Error(r.error || 'No se pudo guardar');
      onGuardado(esEdicion ? 'Cambios guardados' : `${capitalizar(config.nombreItem)} creado${config.femenino ? 'a' : ''}`);
    } catch (err) {
      setError((err as Error).message || 'Error inesperado');
    } finally {
      setGuardando(false);
    }
  };

  const renderCampo = (c: CampoCatalogo<T>) => {
    const id = `catalogo-${c.clave}`;
    const bloqueado = c.bloqueado?.(item) ?? false;
    const valor = valores[c.clave];
    const lista = (opciones[c.clave] ?? []).filter((o) =>
      o.activo !== false || (Array.isArray(valor) ? valor.includes(o.value) : o.value === valor));

    if (c.tipo === 'casillas') {
      const marcados = Array.isArray(valor) ? valor : [];
      return (
        <fieldset key={c.clave} className="space-y-1" disabled={bloqueado}>
          <legend className="text-sm font-medium">{c.etiqueta}{c.obligatorio && ' *'}</legend>
          <div className="flex flex-wrap gap-4">
            {lista.map((o) => (
              <label key={o.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={marcados.includes(o.value)}
                  onChange={(e) => setValores((v) => ({
                    ...v,
                    [c.clave]: e.target.checked ? [...marcados, o.value] : marcados.filter((x) => x !== o.value),
                  }))}
                />
                {o.label}
              </label>
            ))}
          </div>
          {c.ayuda && <p className="text-xs text-muted-foreground">{c.ayuda}</p>}
        </fieldset>
      );
    }

    return (
      <div key={c.clave} className="space-y-1">
        <Label htmlFor={id}>{c.etiqueta}{c.obligatorio && ' *'}</Label>
        <Select
          value={typeof valor === 'string' ? valor : ''}
          onValueChange={(v) => setValores((prev) => ({ ...prev, [c.clave]: v }))}
          disabled={bloqueado}
        >
          <SelectTrigger id={id} aria-describedby={c.ayuda || bloqueado ? `${id}-ayuda` : undefined}>
            <SelectValue placeholder="Seleccionar" />
          </SelectTrigger>
          <SelectContent>
            {lista.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(c.ayuda || bloqueado) && (
          <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">
            {bloqueado ? 'Ya está en uso: no se puede cambiar. Crea uno nuevo si necesitas otro.' : c.ayuda}
          </p>
        )}
      </div>
    );
  };

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && !guardando && onCerrar()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <form onSubmit={guardar} noValidate>
          <DialogHeader>
            <DialogTitle>{esEdicion ? `Editar ${config.nombreItem}` : `${nuevo} ${config.nombreItem}`}</DialogTitle>
            <DialogDescription>{config.ayudaActivo}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1">
              <Label htmlFor="catalogo-descripcion">Descripción *</Label>
              <Input
                id="catalogo-descripcion"
                autoFocus
                maxLength={100}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder={config.placeholder}
                aria-invalid={!!error}
                aria-describedby={error ? 'catalogo-error' : undefined}
              />
            </div>

            {config.conIcono && (
              <div className="space-y-1">
                <Label htmlFor="catalogo-icono">Ícono (emoji, opcional)</Label>
                <Input
                  id="catalogo-icono"
                  maxLength={8}
                  className="w-24 text-center text-lg"
                  value={icono}
                  onChange={(e) => setIcono(e.target.value)}
                  placeholder="🚌"
                />
              </div>
            )}

            {visibles.map(renderCampo)}

            <div className="flex items-center gap-2 rounded-lg border p-3">
              <input id="catalogo-activo" type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="h-4 w-4" />
              <Label htmlFor="catalogo-activo" className="font-normal">Activo</Label>
            </div>

            {error && (
              <p id="catalogo-error" role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
export function CatalogoSimpleConfig<T extends ItemCatalogo>(config: CatalogoSimpleProps<T>) {
  const { titulo, descripcion, Icono, nombreItem, femenino, conIcono, campos, listar, eliminar } = config;
  const [items, setItems] = useState<T[]>([]);
  const [opciones, setOpciones] = useState<Record<string, OpcionCampo[]>>({});
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ abierto: boolean; item: T | null }>({ abierto: false, item: null });
  const [porEliminar, setPorEliminar] = useState<T | null>(null);
  const columnas = useMemo(() => (campos ?? []).filter((c) => c.columna), [campos]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [datos, listasOpciones] = await Promise.all([
        listar(),
        Promise.all((campos ?? []).map(async (c) => [c.clave, typeof c.opciones === 'function' ? await c.opciones() : c.opciones] as const)),
      ]);
      setItems(datos);
      setOpciones(Object.fromEntries(listasOpciones));
    } catch (err) {
      setError((err as Error).message || 'Error inesperado');
    } finally {
      setCargando(false);
    }
  }, [listar, campos]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const mostrarAviso = (mensaje: string) => {
    setAviso(mensaje);
    setTimeout(() => setAviso(null), 4000);
  };

  const confirmarEliminar = async () => {
    if (!porEliminar) return;
    setError(null);
    try {
      const r = await eliminar(porEliminar.id);
      if (!r.success) throw new Error(r.error || 'No se pudo eliminar');
      mostrarAviso(r.message || 'Operación realizada');
      await cargar();
    } catch (err) {
      setError((err as Error).message || 'Error inesperado');
    } finally {
      setPorEliminar(null);
    }
  };

  const ordenados = conIcono ? items : [...items].sort((a, b) => a.descripcion.localeCompare(b.descripcion));
  const nuevo = femenino ? 'Nueva' : 'Nuevo';

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-green-100 rounded-lg" aria-hidden="true">
          <Icono className="h-6 w-6 text-green-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{titulo}</h1>
          <p className="text-sm text-gray-500">{descripcion}</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="bg-red-50 border-l-4 border-red-500 p-4 rounded flex items-center justify-between">
          <span className="text-red-800 text-sm">{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600" aria-label="Cerrar aviso">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {aviso && (
        <div role="status" className="bg-green-50 border-l-4 border-green-500 p-4 rounded flex items-center gap-2">
          <Check className="h-4 w-4 text-green-600" aria-hidden="true" />
          <span className="text-green-800 text-sm">{aviso}</span>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-xs border">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="font-semibold text-gray-900">Catálogo</h2>
          <Button type="button" onClick={() => setEditor({ abierto: true, item: null })} className="bg-green-600 hover:bg-green-700">
            <Plus className="h-4 w-4 mr-1.5" aria-hidden="true" />
            {nuevo} {nombreItem}
          </Button>
        </div>

        {cargando ? (
          <div className="flex items-center justify-center py-12 text-gray-400" role="status">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-500 mr-3" aria-hidden="true" />
            Cargando…
          </div>
        ) : ordenados.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <Icono className="mx-auto h-10 w-10 mb-3 opacity-30" aria-hidden="true" />
            <p>Aún no hay elementos en el catálogo</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <caption className="sr-only">{titulo}</caption>
              <thead>
                <tr className="text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                  {conIcono && <th scope="col" className="text-center py-2 px-4 w-16">Ícono</th>}
                  <th scope="col" className="text-left py-2 px-4">Descripción</th>
                  {columnas.map((c) => <th key={c.clave} scope="col" className="text-left py-2 px-4">{c.etiqueta}</th>)}
                  <th scope="col" className="text-center py-2 px-4">Estado</th>
                  <th scope="col" className="text-right py-2 px-4">Uso</th>
                  <th scope="col" className="text-right py-2 px-4"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map((item) => (
                  <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    {conIcono && <td className="py-3 px-4 text-center text-lg">{item.icono || '—'}</td>}
                    <td className="py-3 px-4 font-medium text-gray-900">{item.descripcion}</td>
                    {columnas.map((c) => <td key={c.clave} className="py-3 px-4 text-sm text-gray-600">{c.columna!(item) || '—'}</td>)}
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        item.activo ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-700'}`}>
                        {item.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-sm text-gray-600">{item.total_uso || 0}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-gray-500 hover:text-blue-600"
                          onClick={() => setEditor({ abierto: true, item })} aria-label={`Editar ${item.descripcion}`}>
                          <Edit2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-gray-500 hover:text-red-600"
                          onClick={() => setPorEliminar(item)} aria-label={`Eliminar o desactivar ${item.descripcion}`}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EditorItem
        abierto={editor.abierto}
        item={editor.item}
        config={config}
        opciones={opciones}
        onCerrar={() => setEditor((e) => ({ ...e, abierto: false }))}
        onGuardado={(mensaje) => {
          setEditor((e) => ({ ...e, abierto: false }));
          mostrarAviso(mensaje);
          cargar();
        }}
      />

      <AlertDialog open={!!porEliminar} onOpenChange={(o) => !o && setPorEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar "{porEliminar?.descripcion}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {porEliminar?.total_uso
                ? `Está en uso (${porEliminar.total_uso}): se desactivará para que no se ofrezca más, sin afectar los registros anteriores.`
                : 'No está en uso: se eliminará del catálogo.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarEliminar} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {porEliminar?.total_uso ? 'Desactivar' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
