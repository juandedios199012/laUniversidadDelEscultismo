/**
 * Combobox genérico "buscar o crear".
 * Filtra una lista mientras se escribe y, si no hay coincidencia exacta,
 * ofrece crear un elemento nuevo con el texto escrito.
 *
 * `onCrear` puede devolver el elemento creado (se selecciona al instante)
 * o `null` si la creación sigue en otro lugar (p. ej. abre un diálogo y el
 * padre selecciona el resultado luego vía `value`).
 */
import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Loader2, Plus, type LucideIcon } from 'lucide-react';

export interface ComboboxBuscarCrearProps<T> {
  items: T[];
  loading: boolean;
  value?: string | null;
  onChange: (id: string) => void;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  getSublabel?: (item: T) => string | undefined;
  /** Texto adicional por el que también se puede buscar. */
  getTextoBusqueda?: (item: T) => string;
  onCrear: (texto: string) => Promise<T | null>;
  textoCrear: (texto: string) => string;
  textoVacio: string;
  icon: LucideIcon;
  placeholder?: string;
  invalid?: boolean;
  id?: string;
}

/** Minúsculas y sin tildes, para buscar sin importar cómo se escribió. */
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function ComboboxBuscarCrear<T>({
  items,
  loading,
  value,
  onChange,
  getId,
  getLabel,
  getSublabel,
  getTextoBusqueda,
  onCrear,
  textoCrear,
  textoVacio,
  icon: Icon,
  placeholder,
  invalid,
  id: idProp,
}: ComboboxBuscarCrearProps<T>) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [creando, setCreando] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const seleccionado = items.find((it) => getId(it) === value);
  const textoSeleccionado = seleccionado ? getLabel(seleccionado) : '';

  // Sincroniza el texto del input con la selección externa
  useEffect(() => {
    if (!open) setQuery(textoSeleccionado);
  }, [textoSeleccionado, open]);

  // Cierra el dropdown si el clic fue fuera del componente
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery(textoSeleccionado);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [textoSeleccionado]);

  const queryTrimmed = query.trim();
  const q = normalizar(queryTrimmed);

  const textoDe = (it: T) => normalizar(`${getLabel(it)} ${getTextoBusqueda?.(it) ?? ''}`);
  const opciones = q ? items.filter((it) => textoDe(it).includes(q)) : items;

  const yaExiste = items.some((it) => normalizar(getLabel(it)) === q);
  const mostrarOpcionCrear = queryTrimmed.length > 0 && !yaExiste;

  const seleccionar = (it: T) => {
    onChange(getId(it));
    setQuery(getLabel(it));
    setOpen(false);
  };

  const handleCrear = async () => {
    if (!queryTrimmed || creando) return;
    setCreando(true);
    try {
      const nuevo = await onCrear(queryTrimmed);
      if (nuevo) seleccionar(nuevo);
      else setOpen(false);
    } finally {
      setCreando(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setQuery(textoSeleccionado);
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (opciones.length === 1) seleccionar(opciones[0]);
      else if (mostrarOpcionCrear && !creando) handleCrear();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div
        className={`flex items-center border rounded-md bg-white transition-colors ${
          open ? 'border-blue-500 ring-2 ring-blue-200' : invalid ? 'border-red-500' : 'border-gray-300'
        }`}
      >
        <Icon className="w-4 h-4 text-gray-400 ml-3 shrink-0" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          autoComplete="off"
          // readOnly (no disabled) mientras carga: así puede recibir el foco inicial
          readOnly={loading}
          aria-busy={loading}
          placeholder={loading ? 'Cargando...' : (placeholder ?? 'Buscar o escribir...')}
          value={open ? query : textoSeleccionado}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="flex-1 py-2 px-2 text-sm bg-transparent focus:outline-hidden disabled:cursor-not-allowed disabled:text-gray-400"
        />
        {loading ? (
          <Loader2 className="w-4 h-4 text-gray-400 mr-3 animate-spin" />
        ) : (
          <ChevronDown className={`w-4 h-4 text-gray-400 mr-3 transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </div>

      {open && !loading && (
        <div
          role="listbox"
          className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto"
        >
          {opciones.length > 0
            ? opciones.map((it) => {
                const itId = getId(it);
                const sub = getSublabel?.(it);
                return (
                  <button
                    key={itId}
                    type="button"
                    role="option"
                    aria-selected={itId === value}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      seleccionar(it);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 transition-colors flex items-center gap-2 ${
                      itId === value ? 'bg-blue-50 font-medium text-blue-700' : 'text-gray-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="flex flex-col items-start">
                      <span>{getLabel(it)}</span>
                      {sub && <span className="text-xs text-gray-400">{sub}</span>}
                    </span>
                    {itId === value && <span className="ml-auto text-blue-500 text-xs">✓</span>}
                  </button>
                );
              })
            : !mostrarOpcionCrear && <p className="px-4 py-3 text-sm text-gray-400 text-center">{textoVacio}</p>}

          {mostrarOpcionCrear && (
            <>
              {opciones.length > 0 && <div className="border-t border-gray-100" />}
              <button
                type="button"
                disabled={creando}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleCrear();
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-blue-600 hover:bg-blue-50 flex items-center gap-2 font-medium transition-colors disabled:opacity-60"
              >
                {creando ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Plus className="w-3.5 h-3.5 shrink-0" />}
                {creando ? `Guardando "${queryTrimmed}"...` : textoCrear(queryTrimmed)}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
