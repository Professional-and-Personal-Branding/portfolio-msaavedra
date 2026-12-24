/**
 * Catálogo de campos traducibles (D1 y D11 de `add-ai-translation-assist`): las diez entidades y los
 * mismos campos que recorre `detectMissingTranslations`. Un spec comprueba que no puedan divergir.
 * Es puro: no importa nada de los módulos de contenido.
 */

export const TRANSLATABLE_ENTITIES = [
  'curatedProfile',
  'profile',
  'language',
  'experience',
  'skillCategory',
  'project',
  'repository',
  'education',
  'certification',
  'socialLink',
] as const;

export type TranslatableEntity = (typeof TRANSLATABLE_ENTITIES)[number];

/** `text` es un `LocalizedText`; `list` es un `LocalizedList` (solo `highlights`). */
export type TranslatableKind = 'text' | 'list';

export interface TranslatableFieldSpec {
  readonly kind: TranslatableKind;
  /** Rótulo fijo en español para la interfaz (coincide con el aviso del constructor). */
  readonly label: string;
  /** Rótulo para el prompt: un valor fijo del catálogo, nunca un dato del CV. */
  readonly context: string;
}

const text = (label: string, context: string): TranslatableFieldSpec => ({
  kind: 'text',
  label,
  context,
});

/** Nombres de las entidades, iguales a los del aviso de faltantes del constructor. */
export const ENTITY_LABELS: Record<TranslatableEntity, string> = {
  curatedProfile: 'Perfil curado',
  profile: 'Perfil base',
  language: 'Idiomas',
  experience: 'Experiencias',
  skillCategory: 'Categorías de skills',
  project: 'Proyectos',
  repository: 'Repositorio',
  education: 'Educación',
  certification: 'Certificaciones',
  socialLink: 'Enlaces',
};

export const TRANSLATABLE_FIELDS: Readonly<
  Record<TranslatableEntity, Readonly<Record<string, TranslatableFieldSpec>>>
> = {
  curatedProfile: {
    title: text('Título', 'perfil-curado.titulo'),
    headline: text('Titular', 'perfil-curado.titular'),
    description: text('Descripción', 'perfil-curado.descripcion'),
    roleType: text('Tipo de rol', 'perfil-curado.tipo-de-rol'),
  },
  profile: {
    headline: text('Titular', 'perfil.titular'),
    summary: text('Resumen', 'perfil.resumen'),
    'availability.modality': text('Disponibilidad: modalidad', 'perfil.disponibilidad-modalidad'),
    'availability.contractType': text('Disponibilidad: contrato', 'perfil.disponibilidad-contrato'),
    'availability.startDate': text('Disponibilidad: inicio', 'perfil.disponibilidad-inicio'),
  },
  language: {
    nameI18n: text('Nombre mostrado', 'idioma.nombre'),
    level: text('Nivel', 'idioma.nivel'),
    detail: text('Detalle', 'idioma.detalle'),
  },
  experience: {
    role: text('Rol', 'experiencia.rol'),
    summary: text('Resumen', 'experiencia.resumen'),
    highlights: { kind: 'list', label: 'Logros', context: 'experiencia.logros' },
  },
  skillCategory: { name: text('Nombre', 'categoria-skills.nombre') },
  project: {
    role: text('Rol', 'proyecto.rol'),
    summary: text('Resumen', 'proyecto.resumen'),
  },
  repository: { description: text('Descripción', 'repositorio.descripcion') },
  education: { degree: text('Título académico', 'formacion.titulo') },
  certification: { name: text('Nombre', 'certificacion.nombre') },
  socialLink: {
    label: text('Etiqueta', 'enlace.etiqueta'),
    description: text('Descripción', 'enlace.descripcion'),
  },
};

export function isTranslatableEntity(value: string): value is TranslatableEntity {
  return (TRANSLATABLE_ENTITIES as readonly string[]).includes(value);
}

/** El campo del catálogo de esa entidad, o `undefined` si no es traducible. */
export function findTranslatableField(
  entity: string,
  field: string,
): TranslatableFieldSpec | undefined {
  if (!isTranslatableEntity(entity)) return undefined;
  const fields = TRANSLATABLE_FIELDS[entity];
  return Object.prototype.hasOwnProperty.call(fields, field) ? fields[field] : undefined;
}

/** `Experiencias · Logros`: el rótulo completo de un campo en la interfaz. */
export function fieldLabel(entity: TranslatableEntity, field: string): string {
  const spec = findTranslatableField(entity, field);
  return `${ENTITY_LABELS[entity]} · ${spec?.label ?? field}`;
}
