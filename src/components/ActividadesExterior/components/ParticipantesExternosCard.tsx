/**
 * Lista y registro manual de participantes externos de una actividad
 * (niños que no son miembros del grupo). Independiente de la lista de
 * scouts y del Anexo 3.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Edit, Plus, Search, Trash2, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { usePermissions } from '@/contexts/PermissionsContext';
import {
  ParticipantesExternosService,
  type ParticipanteExterno,
} from '@/services/participantesExternosService';
import ParticipanteExternoDialog from '../dialogs/ParticipanteExternoDialog';

interface Props {
  actividadId: string;
}

/** Minúsculas y sin tildes, para buscar sin importar cómo se escribió. */
const normalizarBusqueda = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const ParticipantesExternosCard: React.FC<Props> = ({ actividadId }) => {
  const { tienePermisoAireLibre } = usePermissions();
  const puedeGestionar = tienePermisoAireLibre('inscribir_participantes');

  const [participantes, setParticipantes] = useState<ParticipanteExterno[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [dialogAbierto, setDialogAbierto] = useState(false);
  const [editando, setEditando] = useState<ParticipanteExterno | null>(null);
  const [aEliminar, setAEliminar] = useState<ParticipanteExterno | null>(null);

  const cargar = useCallback(async () => {
    try {
      setParticipantes(await ParticipantesExternosService.listar(actividadId));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCargando(false);
    }
  }, [actividadId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtrados = useMemo(() => {
    const q = normalizarBusqueda(busqueda.trim());
    if (!q) return participantes;
    return participantes.filter((p) =>
      normalizarBusqueda(`${p.nombres} ${p.apellidos} ${p.dni} ${p.codigo_asociado ?? ''}`).includes(q),
    );
  }, [participantes, busqueda]);

  const abrirNuevo = () => {
    setEditando(null);
    setDialogAbierto(true);
  };

  const abrirEdicion = (p: ParticipanteExterno) => {
    setEditando(p);
    setDialogAbierto(true);
  };

  const confirmarEliminar = async () => {
    if (!aEliminar) return;
    try {
      await ParticipantesExternosService.eliminar(aEliminar.id);
      toast.success('Participante eliminado');
      await cargar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setAEliminar(null);
    }
  };

  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Participantes externos</CardTitle>
          <CardDescription>
            {participantes.length} registrados · niños de otros grupos que no son miembros del grupo
          </CardDescription>
        </div>
        {puedeGestionar && (
          <Button onClick={abrirNuevo}>
            <Plus className="h-4 w-4 mr-2" />
            Registrar participante
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {cargando ? (
          <p className="text-center text-muted-foreground py-8">Cargando…</p>
        ) : participantes.length === 0 ? (
          <div className="text-center py-10">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">Aún no hay participantes externos.</p>
          </div>
        ) : (
          <>
            <div className="relative mb-3 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar por nombre, DNI o código"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                aria-label="Buscar participante externo"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-2 font-medium w-12">#</th>
                    <th className="text-left py-2 px-2 font-medium">Nombres</th>
                    <th className="text-left py-2 px-2 font-medium">Apellidos</th>
                    <th className="text-left py-2 px-2 font-medium">DNI</th>
                    <th className="text-center py-2 px-2 font-medium">Edad</th>
                    <th className="text-left py-2 px-2 font-medium">Código Asociado</th>
                    <th className="text-left py-2 px-2 font-medium">Contacto Emergencia</th>
                    <th className="text-left py-2 px-2 font-medium">Número de Contacto</th>
                    {puedeGestionar && <th className="py-2 px-2" />}
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((p, i) => (
                    <tr key={p.id} className="border-b hover:bg-muted/50">
                      <td className="py-2 px-2 text-muted-foreground">{i + 1}</td>
                      <td className="py-2 px-2">{p.nombres}</td>
                      <td className="py-2 px-2">{p.apellidos}</td>
                      <td className="py-2 px-2 font-mono">{p.dni}</td>
                      <td className="py-2 px-2 text-center">{p.edad}</td>
                      <td className="py-2 px-2 font-mono">{p.codigo_asociado || '—'}</td>
                      <td className="py-2 px-2">
                        {p.contacto_emergencia || <span className="text-amber-600">Falta completar</span>}
                      </td>
                      <td className="py-2 px-2 font-mono whitespace-nowrap">
                        {p.contacto_telefono ? (
                          <a href={`tel:${p.contacto_telefono}`} className="text-blue-600 hover:underline">
                            {p.contacto_telefono}
                          </a>
                        ) : (
                          <span className="text-amber-600 font-sans">Falta completar</span>
                        )}
                      </td>
                      {puedeGestionar && (
                        <td className="py-2 px-2">
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => abrirEdicion(p)} title="Editar">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={() => setAEliminar(p)}
                              title="Eliminar"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtrados.length === 0 && (
                <p className="text-center text-muted-foreground py-6">Sin resultados para “{busqueda}”.</p>
              )}
            </div>
          </>
        )}
      </CardContent>

      {puedeGestionar && (
        <ParticipanteExternoDialog
          open={dialogAbierto}
          onOpenChange={setDialogAbierto}
          actividadId={actividadId}
          participante={editando}
          onSaved={cargar}
        />
      )}

      <AlertDialog open={aEliminar !== null} onOpenChange={(o) => !o && setAEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar participante?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará a {aEliminar?.nombres} {aEliminar?.apellidos} (DNI {aEliminar?.dni}) de esta actividad.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={confirmarEliminar}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

export default ParticipantesExternosCard;
