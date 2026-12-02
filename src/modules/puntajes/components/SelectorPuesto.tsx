/**
 * Botones de puesto (1°, 2°, …) para UNA patrulla.
 * Son botones de alternar (aria-pressed): tocar el puesto elegido lo quita.
 * Se navega con Tab y se activa con Enter/Espacio.
 */
const COLOR_PUESTO: Record<number, string> = {
  1: 'bg-yellow-400 border-yellow-500 text-white',
  2: 'bg-gray-400 border-gray-500 text-white',
  3: 'bg-orange-400 border-orange-500 text-white',
  4: 'bg-blue-500 border-blue-600 text-white',
};

interface Props {
  /** Cuántos puestos mostrar. */
  cantidad: number;
  /** Puesto elegido (undefined = sin puesto). */
  valor?: number;
  onCambiar: (puesto: number | undefined) => void;
  /** Nombre de la patrulla, para lectores de pantalla. */
  etiqueta: string;
  /** Puntos de cada puesto, para mostrarlos. */
  puntosDe: (puesto: number) => number;
}

export function SelectorPuesto({ cantidad, valor, onCambiar, etiqueta, puntosDe }: Props) {
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={`Puesto de ${etiqueta}`}>
      {Array.from({ length: cantidad }, (_, i) => i + 1).map((n) => {
        const activo = valor === n;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={activo}
            aria-label={`${n}° puesto, ${puntosDe(n)} puntos`}
            onClick={() => onCambiar(activo ? undefined : n)}
            className={`w-9 h-9 rounded-full text-sm font-bold border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
              activo ? COLOR_PUESTO[n] ?? COLOR_PUESTO[4] : 'bg-background border-input text-muted-foreground hover:border-foreground/40'
            }`}
          >
            {n}°
          </button>
        );
      })}
      {valor && <span className="ml-1 text-sm font-semibold">{puntosDe(valor)} pts</span>}
    </div>
  );
}
