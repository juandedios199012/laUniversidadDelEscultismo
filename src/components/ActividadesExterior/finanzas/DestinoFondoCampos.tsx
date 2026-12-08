/**
 * Campos para marcar una donación CON DESTINO (fondo restringido).
 * Una donación libre va a la caja común; una con destino es un compromiso
 * con el donante: se le aplican gastos concretos y se rinde cuenta de ella.
 * Lo usan el registro de un ingreso y la edición del destino.
 */
import React, { useEffect, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RubrosService, opcionesConActual, type Rubro } from '@/services/rubrosService';

export interface DestinoValor {
  conDestino: boolean;
  destino: string;
  /** null = cualquier rubro. */
  rubroId: string | null;
}

export const DESTINO_VACIO: DestinoValor = { conDestino: false, destino: '', rubroId: null };

const CUALQUIER_RUBRO = '__todos__';

/** Mensaje de error, o null si es válido. */
export function validarDestino(v: DestinoValor): string | null {
  if (!v.conDestino) return null;
  const n = v.destino.trim().length;
  return n < 3 || n > 300 ? 'Describe para qué es la donación (entre 3 y 300 caracteres)' : null;
}

interface Props {
  valor: DestinoValor;
  onChange: (v: DestinoValor) => void;
  error?: string | null;
  /** Prefijo de ids (dos instancias en la misma página). */
  idBase?: string;
}

const DestinoFondoCampos: React.FC<Props> = ({ valor, onChange, error, idBase = 'destino' }) => {
  const [rubros, setRubros] = useState<Rubro[]>([]);

  useEffect(() => {
    if (!valor.conDestino || rubros.length > 0) return;
    RubrosService.listar()
      .then(setRubros)
      .catch(() => setRubros([]));
  }, [valor.conDestino, rubros.length]);

  const opciones = opcionesConActual(rubros, (r) => r.id === valor.rubroId);

  return (
    <fieldset className="space-y-3 rounded-md border p-3">
      <div className="flex items-start gap-2">
        <Checkbox
          id={`${idBase}-check`}
          checked={valor.conDestino}
          onCheckedChange={(c) => onChange({ ...valor, conDestino: c === true })}
          aria-describedby={`${idBase}-ayuda`}
        />
        <div className="space-y-0.5">
          <Label htmlFor={`${idBase}-check`} className="font-medium">El donante indicó un destino específico</Label>
          <p id={`${idBase}-ayuda`} className="text-xs text-muted-foreground">
            Ej.: “solo para víveres”. Se le aplican los gastos que financia y se sabe cuánto falta usar.
            Si no, la donación va a la caja común.
          </p>
        </div>
      </div>

      {valor.conDestino && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`${idBase}-texto`}>¿Para qué es? *</Label>
            <Input
              id={`${idBase}-texto`}
              maxLength={300}
              value={valor.destino}
              onChange={(e) => onChange({ ...valor, destino: e.target.value })}
              placeholder="Ej. Víveres del campamento"
              aria-invalid={!!error}
              aria-describedby={error ? `${idBase}-error` : undefined}
            />
            {error && <p id={`${idBase}-error`} role="alert" className="text-xs text-red-600">{error}</p>}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`${idBase}-rubro`}>Solo gastos del rubro (opcional)</Label>
            <Select
              value={valor.rubroId ?? CUALQUIER_RUBRO}
              onValueChange={(v) => onChange({ ...valor, rubroId: v === CUALQUIER_RUBRO ? null : v })}
            >
              <SelectTrigger id={`${idBase}-rubro`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={CUALQUIER_RUBRO}>Cualquier rubro</SelectItem>
                {opciones.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.icono ? `${r.icono} ` : ''}{r.descripcion}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </fieldset>
  );
};

export default DestinoFondoCampos;
