// ============================================================================
// SCHEMA ZOD - PARTICIPANTE EXTERNO (actividad al aire libre)
// ============================================================================
// Fuente única de validación para participantes que no son miembros del
// grupo. La usa el registro manual y la reutilizará la importación desde
// Google Forms (DRY). La BD repite estas reglas con CHECK constraints en
// database/174_participantes_externos_actividad.sql: mantener sincronizado.
// ============================================================================

import { z } from 'zod';

export const EDAD_MIN = 5;
export const EDAD_MAX = 25;

/** Quita espacios extremos y colapsa los internos. */
export const normalizarNombre = (valor: string): string =>
  valor.trim().replace(/\s+/g, ' ');

// Letras (incluye tildes y ñ), espacios, apóstrofo, guion y punto.
const NOMBRE_REGEX = /^[\p{L}][\p{L}\s'.-]*$/u;

const nombreSchema = (campo: string) =>
  z
    .string()
    .transform(normalizarNombre)
    .pipe(
      z
        .string()
        .min(2, `${campo}: mínimo 2 caracteres`)
        .max(100, `${campo}: máximo 100 caracteres`)
        .regex(NOMBRE_REGEX, `${campo}: solo letras y espacios`),
    );

export const participanteExternoSchema = z.object({
  nombres: nombreSchema('Nombres'),
  apellidos: nombreSchema('Apellidos'),
  dni: z
    .string()
    .trim()
    .regex(/^\d{8}$/, 'El DNI debe tener 8 dígitos'),
  // Vacío → undefined, para no convertirlo en 0 y mostrar "Ingresa la edad".
  edad: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.coerce
      .number({ message: 'Ingresa la edad' })
      .int('La edad debe ser un número entero')
      .min(EDAD_MIN, `La edad mínima es ${EDAD_MIN}`)
      .max(EDAD_MAX, `La edad máxima es ${EDAD_MAX}`),
  ),
});

/** Valores tal como los escribe el usuario en el formulario. */
export type ParticipanteExternoInput = z.input<typeof participanteExternoSchema>;
/** Valores ya validados y normalizados. */
export type ParticipanteExternoData = z.output<typeof participanteExternoSchema>;
