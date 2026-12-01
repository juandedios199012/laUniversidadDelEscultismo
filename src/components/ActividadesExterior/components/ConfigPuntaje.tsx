/**
 * Forma de puntuar los juegos de una actividad (pestaña Puntajes).
 *  - Manual: se escriben los puntos de cada patrulla.
 *  - Por puesto: se marcan puestos y cada puesto da los puntos configurados
 *    aquí (de 1 a 4 puestos; vacío = ese puesto no se usa).
 * Reglas iguales a la BD (_puntos_por_puesto_validos): enteros 0–1000,
 * sin huecos y de mayor a menor (1° ≥ 2° ≥ …).
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_PUESTOS, type ModoPuntaje } from '@/services/subcamposService';

interface Props {
  modo: ModoPuntaje;
  puntosPorPuesto: number[] | null;
  puedeEditar: boolean;
  onGuardar: (modo: ModoPuntaje, puntosPorPuesto?: number[]) => Promise<boolean>;
}

const OPCIONES: { valor: ModoPuntaje; titulo: string; detalle: string }[] = [
  { valor: 'MANUAL', titulo: 'Manual', detalle: 'Se escriben los puntos de cada patrulla en cada juego' },
  { valor: 'POR_PUESTO', titulo: 'Por puesto', detalle: 'Se marca el puesto de cada patrulla; cada puesto da los puntos configurados' },
];

/** Valida y convierte los campos (texto) a la lista de puntos. Devuelve error o la lista. */
function leerPuntos(valores: string[]): { error?: string; puntos?: number[] } {
  const usados = valores.map((v) => v.trim());
  const ultimo = usados.reduce((idx, v, i) => (v !== '' ? i : idx), -1);
  if (ultimo < 0) return { error: 'Indica al menos los puntos del 1° puesto' };
  const puntos: number[] = [];
  for (let i = 0; i <= ultimo; i++) {
    if (usados[i] === '') return { error: `Falta el ${i + 1}° puesto (no puede haber huecos)` };
    const n = Number(usados[i]);
    if (!Number.isInteger(n) || n < 0 || n > 1000) return { error: `El ${i + 1}° puesto debe ser un entero entre 0 y 1000` };
    if (i > 0 && n > puntos[i - 1]) return { error: `El ${i + 1}° puesto no puede dar más puntos que el ${i}°` };
    puntos.push(n);
  }
  return { puntos };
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

  const lectura = leerPuntos(valores);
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
        {OPCIONES.map((op) => {
          const activo = modoSel === op.valor;
          return (
            <button
              key={op.valor}
              type="button"
              role="radio"
              aria-checked={activo}
              disabled={!puedeEditar}
              onClick={() => setModoSel(op.valor)}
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
