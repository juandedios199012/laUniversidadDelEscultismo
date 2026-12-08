/**
 * Selector de comprobante OPCIONAL: se pide en cada movimiento de dinero o
 * aporte, pero nunca se exige. Solo elige el archivo; quien lo usa lo sube
 * al guardar (así no quedan archivos huérfanos si se cancela).
 */
import React, { useRef } from 'react';
import { Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const MAX_COMPROBANTE = 10 * 1024 * 1024;

/** Mensaje de error del archivo, o null si es válido (o no hay archivo). */
export function validarComprobante(archivo: File | null): string | null {
  if (!archivo) return null;
  if (archivo.size > MAX_COMPROBANTE) return 'El archivo no puede superar 10 MB';
  if (!archivo.type.startsWith('image/') && archivo.type !== 'application/pdf') return 'Adjunta una imagen o un PDF';
  return null;
}

interface Props {
  id: string;
  archivo: File | null;
  onChange: (archivo: File | null) => void;
  /** Texto del botón (p. ej. "Adjuntar constancia"). */
  etiqueta?: string;
  ayuda?: string;
  error?: string | null;
}

const ComprobanteOpcional: React.FC<Props> = ({
  id, archivo, onChange, etiqueta = 'Adjuntar comprobante', ayuda, error,
}) => {
  const ref = useRef<HTMLInputElement>(null);
  const ayudaId = `${id}-ayuda`;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1">
      <input
        ref={ref}
        id={id}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        aria-describedby={[ayuda ? ayudaId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined}
      />
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}>
          <Paperclip className="h-4 w-4 mr-2" aria-hidden="true" />
          {archivo ? archivo.name : `${etiqueta} (opcional)`}
        </Button>
        {archivo && (
          <Button
            type="button" variant="ghost" size="icon" className="h-8 w-8"
            onClick={() => { onChange(null); if (ref.current) ref.current.value = ''; }}
            aria-label="Quitar archivo"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      {ayuda && <p id={ayudaId} className="text-xs text-muted-foreground">{ayuda}</p>}
      {error && <p id={errorId} role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
};

export default ComprobanteOpcional;
