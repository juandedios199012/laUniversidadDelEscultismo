/**
 * Menú de un clic para asignar algo a un destino (DRY):
 *  - mover un participante (scout o externo) a otra patrulla;
 *  - asignar el sub campo de un juego.
 * Alternativa sin arrastre, accesible y cómoda en pantallas táctiles.
 */
import React from 'react';
import { Tent, type LucideIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface Destino {
  id: string;
  etiqueta: string;
}

interface Props {
  /** Elemento que abre el menú (botón ⇄ o el valor actual). */
  trigger: React.ReactNode;
  /** Destinos posibles (ya filtrados). */
  destinos: Destino[];
  /** Destino actual (null = ninguno). */
  actualId: string | null;
  onMover: (destinoId: string | null) => void;
  titulo?: string;
  /** Texto de la opción "ninguno". */
  textoNinguno?: string;
  textoVacio?: string;
  icono?: LucideIcon;
}

export function MenuAsignar({
  trigger,
  destinos,
  actualId,
  onMover,
  titulo = 'Mover a…',
  textoNinguno = 'Sin patrulla',
  textoVacio = 'No hay otras patrullas.',
  icono: Icono = Tent,
}: Props) {
  const otras = destinos.filter((d) => d.id !== actualId);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
        <DropdownMenuLabel>{titulo}</DropdownMenuLabel>
        {otras.length === 0 && (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">{textoVacio}</p>
        )}
        {otras.map((d) => (
          <DropdownMenuItem key={d.id} onClick={() => onMover(d.id)}>
            <Icono className="h-4 w-4 mr-2 text-blue-600" />
            <span className="truncate">{d.etiqueta}</span>
          </DropdownMenuItem>
        ))}
        {actualId !== null && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onMover(null)}>{textoNinguno}</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
