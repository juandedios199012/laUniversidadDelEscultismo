/** Mensaje de error bajo un campo de formulario (accesible para lectores de pantalla). */
export function CampoError({ mensaje }: { mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p className="text-xs text-red-600" role="alert">
      {mensaje}
    </p>
  );
}
