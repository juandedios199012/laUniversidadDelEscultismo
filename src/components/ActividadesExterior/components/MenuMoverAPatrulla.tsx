/**
 * Menú "Mover a…" para cambiar de patrulla a un participante con un clic
 * (scouts del grupo y externos). Alternativa sin arrastre, accesible y
 * cómoda en pantallas táctiles.
 */
import React from 'react';
import { Tent } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface DestinoPatrulla {
  id: string;
  etiqueta: string;
}

interface Props {
  /** Elemento que abre el menú (botón ⇄ o el nombre de la patrulla actual). */
  trigger: React.ReactNode;
  /** Patrullas posibles (ya filtradas por tipo de participante). */
  destinos: DestinoPatrulla[];
  /** Patrulla actual del participante (null = sin patrulla). */
  actualId: string | null;
  onMover: (patrullaId: string | null) => void;
}

export function MenuMoverAPatrulla({ trigger, destinos, actualId, onMover }: Props) {
  const otras = destinos.filter((d) => d.id !== actualId);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
        <DropdownMenuLabel>Mover a…</DropdownMenuLabel>
        {otras.length === 0 && (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">No hay otras patrullas.</p>
        )}
        {otras.map((d) => (
          <DropdownMenuItem key={d.id} onClick={() => onMover(d.id)}>
            <Tent className="h-4 w-4 mr-2 text-blue-600" />
            <span className="truncate">{d.etiqueta}</span>
          </DropdownMenuItem>
        ))}
        {actualId !== null && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onMover(null)}>Sin patrulla</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
