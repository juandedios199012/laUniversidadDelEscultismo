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

/**
 * Quita espacios extremos, colapsa los internos y unifica los apóstrofos:
 * Mac, iPhone, Word y los PDF escriben ’ ‘ ʼ ´ ` en vez de ' (O’Brien,
 * D’Angelo). Se guardan siempre como ' para que buscar y comparar funcione.
 * La BD hace lo mismo en _normalizar_nombre (migración 195).
 */
export const normalizarNombre = (valor: string): string =>
  valor.trim().replace(/\s+/g, ' ').replace(/[’‘ʼ´`]/g, "'");

// Letras de cualquier idioma, espacios, apóstrofo, guion y punto.
const NOMBRE_REGEX = /^[\p{L}][\p{L}\s'.-]*$/u;

const CODIGO_ASOCIADO_REGEX = /^[A-Z0-9-]{3,20}$/;

/** Cód. Asociado opcional. Se guarda en mayúsculas; vacío → undefined (NULL en BD). */
const codigoAsociadoSchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .refine((v) => v === '' || CODIGO_ASOCIADO_REGEX.test(v), 'Solo letras, números y guiones (3 a 20)')
  .transform((v) => v || undefined);
/**
 * Letras latinas de cualquier idioma: español (á, ñ, ü) y extranjeras
 * (ç, ö, ø, ß, š, ł, ő, ș, ẞ…). Rangos Unicode explícitos —y no \p{L}— para
 * que la BD (regex de PostgreSQL, independiente del locale) use exactamente
 * el mismo conjunto. Excluye × y ÷.
 */
const LETRA_LATINA = 'A-Za-zÀ-ÖØ-öø-ɏḀ-ỿ';
// Nombre del contacto + parentesco con ( ) - / , p. ej. "Rosa Pérez (mamá)" o "Rosa Pérez - madre/tutora".
// Mismo conjunto que chk_pext_contacto_emergencia en la BD (migración 195).
const CONTACTO_NOMBRE_REGEX = new RegExp(`^[${LETRA_LATINA}][${LETRA_LATINA} '.()/-]*$`);
// Número normalizado: dígitos con '+' opcional (chk_pext_contacto_telefono).
const TELEFONO_REGEX = /^\+?\d{7,15}$/;

/** "987 654-321" / "(01) 456.7890" → solo dígitos y '+' inicial. */
export const normalizarTelefono = (valor: string): string =>
  valor.replace(/[\s().-]/g, '');

const nombreSchema = (
  campo: string,
  regex: RegExp = NOMBRE_REGEX,
  mensajeFormato = `${campo}: usa letras, espacios, apóstrofo ('), guion o punto`,
) =>
  z
    .string()
    .transform(normalizarNombre)
    .pipe(
      z
        .string()
        .min(2, `${campo}: mínimo 2 caracteres`)
        .max(100, `${campo}: máximo 100 caracteres`)
        .regex(regex, mensajeFormato),
    );

export const participanteExternoSchema = z.object({
  nombres: nombreSchema('Nombres'),
  apellidos: nombreSchema('Apellidos'),
  dni: z
    .string()
    .trim()
    .regex(/^\d{8,12}$/, 'El documento debe tener de 8 a 12 dígitos'),
  // Vacío → undefined, para no convertirlo en 0 y mostrar "Ingresa la edad".
  edad: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.coerce
      .number({ message: 'Ingresa la edad' })
      .int('La edad debe ser un número entero')
      .min(EDAD_MIN, `La edad mínima es ${EDAD_MIN}`)
      .max(EDAD_MAX, `La edad máxima es ${EDAD_MAX}`),
  ),
  codigo_asociado: codigoAsociadoSchema,
  // "Contacto Emergencia" = nombre del contacto + Número de Contacto.
  contacto_emergencia: nombreSchema(
    'Contacto de emergencia',
    CONTACTO_NOMBRE_REGEX,
    "Empieza con una letra; usa letras, espacios, apóstrofo (') y ( ) - / .",
  ),
  contacto_telefono: z
    .string()
    .transform(normalizarTelefono)
    .pipe(
      z
        .string()
        .min(1, 'Ingresa el número de contacto')
        .regex(TELEFONO_REGEX, 'Número inválido (7 a 15 dígitos)'),
    ),
});

/** Valores tal como los escribe el usuario en el formulario. */
export type ParticipanteExternoInput = z.input<typeof participanteExternoSchema>;
/** Valores ya validados y normalizados. */
export type ParticipanteExternoData = z.output<typeof participanteExternoSchema>;

// ============================================================================
// PATRULLA EXTERNA (cabecera + integrantes), como en el Google Form
// ============================================================================

/** Tamaño habitual de una patrulla. Solo se usa para AVISAR, no bloquea. */
export const INTEGRANTES_SUGERIDOS = { min: 2, max: 8 } as const;

const PATRULLA_REGEX = /^[\p{L}\d][\p{L}\d\s'.-]*$/u;

/** Un integrante: los mismos campos del participante + id si ya existe. */
export const integranteSchema = participanteExternoSchema.extend({
  id: z.string().optional(),
});

export const patrullaExternaSchema = z
  .object({
    grupo_scout_id: z.string().min(1, 'Selecciona un Grupo Scout'),
    nombre: nombreSchema('Patrulla', PATRULLA_REGEX),
    integrantes: z.array(integranteSchema),
  })
  // DNI y Código Asociado no se pueden repetir dentro de la misma patrulla
  .superRefine((p, ctx) => {
    const vistos = { dni: new Map<string, number>(), codigo_asociado: new Map<string, number>() };
    p.integrantes.forEach((it, i) => {
      (['dni', 'codigo_asociado'] as const).forEach((campo) => {
        const valor = it[campo];
        if (!valor) return;
        const previo = vistos[campo].get(valor);
        if (previo !== undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['integrantes', i, campo],
            message: `Repetido con la fila ${previo + 1}`,
          });
        } else {
          vistos[campo].set(valor, i);
        }
      });
    });
  });

export type PatrullaExternaInput = z.input<typeof patrullaExternaSchema>;
export type PatrullaExternaData = z.output<typeof patrullaExternaSchema>;

// ============================================================================
// GRUPO SCOUT EXTERNO (alta rápida desde "buscar o crear")
// Campos obligatorios del módulo Grupo Scout; la fecha de fundación es
// opcional para grupos externos (ver migración 177).
// ============================================================================

/** Departamentos del Perú (para evitar variantes escritas a mano). */
export const REGIONES_PERU = [
  'Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao',
  'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque',
  'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno',
  'San Martín', 'Tacna', 'Tumbes', 'Ucayali',
] as const;

const textoSchema = (campo: string, max: number) =>
  z
    .string()
    .transform(normalizarNombre)
    .pipe(z.string().min(2, `${campo}: mínimo 2 caracteres`).max(max, `${campo}: máximo ${max} caracteres`));

export const grupoScoutExternoSchema = z.object({
  nombre: textoSchema('Nombre', 150),
  numeral: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .pipe(z.string().regex(/^[0-9A-Z-]{1,10}$/, 'Numeral inválido (ej. 12)')),
  localidad: textoSchema('Localidad', 100),
  region: z.enum(REGIONES_PERU, { message: 'Selecciona una región' }),
});

export type GrupoScoutExternoInput = z.input<typeof grupoScoutExternoSchema>;

// ============================================================================
// STAFF EXTERNO (p. ej. jefe de juego de otro grupo). Reutiliza las mismas
// reglas de nombres y teléfono (DRY). Sincronizado con api_agregar_staff_externo.
// ============================================================================
export const staffExternoSchema = z.object({
  nombres: nombreSchema('Nombres'),
  apellidos: nombreSchema('Apellidos'),
  celular: z
    .string()
    .transform(normalizarTelefono)
    .pipe(z.string().min(1, 'Ingresa el celular').regex(TELEFONO_REGEX, 'Celular inválido (7 a 15 dígitos)')),
  // Opcional: vacío → undefined
  numero_documento: z
    .string()
    .transform((v) => v.replace(/\s/g, ''))
    .refine((v) => v === '' || /^\d{8,12}$/.test(v), 'El documento debe tener de 8 a 12 dígitos')
    .transform((v) => v || undefined),
  correo: z
    .string()
    .transform((v) => v.trim().toLowerCase())
    .refine((v) => v === '' || z.string().email().safeParse(v).success, 'Correo inválido')
    .transform((v) => v || undefined),
  codigo_asociado: codigoAsociadoSchema,
  grupo_scout_id: z.string().min(1, 'Selecciona un Grupo Scout'),
});

export type StaffExternoInput = z.input<typeof staffExternoSchema>;
export type StaffExternoData = z.output<typeof staffExternoSchema>;
export type GrupoScoutExternoData = z.output<typeof grupoScoutExternoSchema>;
