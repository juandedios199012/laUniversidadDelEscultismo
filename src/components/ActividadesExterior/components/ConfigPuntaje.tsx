/**
 * Forma de puntuar los juegos de una actividad (pestaña Puntajes).
 *  - Manual: se escriben los puntos de cada patrulla.
 *  - Por puesto: se marcan puestos y cada puesto da los puntos configurados
 *    aquí (de 1 a 4 puestos; vacío = ese puesto no se usa).
 * Las reglas de validación viven en @/modules/puntajes (espejo de la BD).
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  LISTA_ESTRATEGIAS,
  MAX_PUESTOS,
  validarPuntosPorPuesto,
  type ModoPuntaje,
} from '@/modules/puntajes';

interface Props {
  modo: ModoPuntaje;
  puntosPorPuesto: number[] | null;
  puedeEditar: boolean;
  onGuardar: (modo: ModoPuntaje, puntosPorPuesto?: number[]) => Promise<boolean>;
}

export function ConfigPuntaje({ modo, puntosPorPuesto, puedeEditar, onGuardar }: Props) {
  const [modoSel, setModoSel] = useState<ModoPuntaje>(modo);
  const [valores, setValores] = useState<string[]>(Array(MAX_PUESTOS).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setModoSel(modo);
    setValores(Array.from({ length: MAX_PUESTOS }, (_, i) => (puntosPorPuesto?.[i] ?? '').toString()));
  }, [modo, puntosPorPuesto]);

  const lectura = validarPuntosPorPuesto(valores);
  const sinCambios =
    modoSel === modo &&
    (modoSel === 'MANUAL' || JSON.stringify(lectura.puntos ?? null) === JSON.stringify(puntosPorPuesto ?? null));

  const guardar = async () => {
    if (modoSel === 'POR_PUESTO' && lectura.error) {
      setError(lectura.error);
      return;
    }
    setError(null);
    setGuardando(true);
    await onGuardar(modoSel, modoSel === 'POR_PUESTO' ? lectura.puntos : undefined);
    setGuardando(false);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">¿Cómo se puntúan los juegos de esta actividad?</p>
      <div role="radiogroup" aria-label="Forma de puntuar" className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {LISTA_ESTRATEGIAS.map((op) => {
          const activo = modoSel === op.modo;
          return (
            <button
              key={op.modo}
              type="button"
              role="radio"
              aria-checked={activo}
              disabled={!puedeEditar}
              onClick={() => setModoSel(op.modo)}
              className={`text-left rounded-lg border p-3 transition-colors disabled:cursor-not-allowed ${
                activo ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/50'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <span className={`h-3.5 w-3.5 rounded-full border-2 ${activo ? 'border-primary bg-primary' : 'border-muted-foreground'}`} />
                {op.titulo}
              </span>
              <span className="block text-xs text-muted-foreground mt-1 ml-5">{op.detalle}</span>
            </button>
          );
        })}
      </div>

      {modoSel === 'POR_PUESTO' && (
        <div className="rounded-lg border p-3 space-y-2">
          <p className="text-sm font-medium">Puntos por puesto</p>
          <div className="flex flex-wrap items-end gap-3">
            {valores.map((v, i) => (
              <div key={i} className="space-y-1">
                <label htmlFor={`puesto-${i + 1}`} className="text-xs text-muted-foreground">{i + 1}° puesto</label>
                <Input
                  id={`puesto-${i + 1}`}
                  inputMode="numeric"
                  maxLength={4}
                  className="w-20 text-center"
                  placeholder={i === 0 ? 'Ej. 1' : '—'}
                  value={v}
                  disabled={!puedeEditar}
                  onChange={(e) => setValores((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Deja vacíos los puestos que no se usan. Un puesto puede dar 0 puntos. Al cambiar los valores se
            recalculan los resultados ya registrados.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      {puedeEditar && !sinCambios && (
        <Button onClick={guardar} disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar forma de puntuar'}
        </Button>
      )}
    </div>
  );
}
