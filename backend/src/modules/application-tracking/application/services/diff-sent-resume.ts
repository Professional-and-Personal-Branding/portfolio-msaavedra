import { ExportedResumeDocument } from '../../../curated-profile/application/ports/curated-profile-resume-exporter';

/** Secciones que se comparan, en el orden en que se informan. */
export const SENT_RESUME_SECTIONS = [
  'basics',
  'work',
  'education',
  'certificates',
  'skills',
  'languages',
  'projects',
] as const;
export type SentResumeSection = (typeof SENT_RESUME_SECTIONS)[number];

export interface SentResumeChangedItem {
  /** Etiqueta legible del ítem («empresa — puesto», el nombre del proyecto…). */
  readonly item: string;
  /** Nombres de los campos del documento que cambiaron. */
  readonly fields: string[];
}

export interface SentResumeSectionDiff {
  readonly section: SentResumeSection;
  readonly added: string[];
  readonly removed: string[];
  readonly changed: SentResumeChangedItem[];
}

export interface SentResumeDiff {
  /** ISO 8601 del momento de la comparación. */
  readonly comparedAt: string;
  readonly unchanged: boolean;
  readonly sections: SentResumeSectionDiff[];
}

type Item = Record<string, unknown>;

interface ListSpec {
  readonly section: Exclude<SentResumeSection, 'basics'>;
  /** Campos que forman la identidad del ítem. */
  readonly identity: readonly string[];
  /** Campos con los que se arma la etiqueta, unidos con « — ». */
  readonly label: readonly string[];
}

/** Identidad de cada lista (D6): lo que no cambia aunque se edite el contenido del ítem. */
const LISTS: readonly ListSpec[] = [
  { section: 'work', identity: ['name', 'position', 'startDate'], label: ['name', 'position'] },
  {
    section: 'education',
    identity: ['institution', 'area', 'startDate'],
    label: ['institution', 'area'],
  },
  { section: 'certificates', identity: ['name', 'issuer'], label: ['name', 'issuer'] },
  { section: 'skills', identity: ['name'], label: ['name'] },
  { section: 'languages', identity: ['language'], label: ['language'] },
  { section: 'projects', identity: ['name', 'type'], label: ['name'] },
];

/** JSON con las claves ordenadas: dos valores iguales dan el mismo texto sin importar el orden. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    const body = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`);
    return `{${body.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** Campos (de los dos objetos) cuyo valor difiere, en el orden en que aparecen. */
function differingFields(before: Item, after: Item): string[] {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return keys.filter((key) => canonical(before[key]) !== canonical(after[key]));
}

function text(item: Item, field: string): string {
  const value = item[field];
  return typeof value === 'string' ? value : '';
}

function asItems(value: unknown): Item[] {
  return Array.isArray(value)
    ? value.filter(
        (entry): entry is Item =>
          typeof entry === 'object' && entry !== null && !Array.isArray(entry),
      )
    : [];
}

/** Ítems por identidad; una identidad repetida se distingue con su orden de aparición. */
function indexByIdentity(items: Item[], spec: ListSpec): Map<string, Item> {
  const seen = new Map<string, number>();
  const index = new Map<string, Item>();
  for (const item of items) {
    const base = spec.identity.map((field) => text(item, field)).join('\u0001');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    index.set(`${base}\u0002${count}`, item);
  }
  return index;
}

function labelOf(item: Item, spec: ListSpec): string {
  return spec.label
    .map((field) => text(item, field))
    .filter((part) => part.length > 0)
    .join(' — ');
}

function diffList(
  spec: ListSpec,
  sent: ExportedResumeDocument,
  current: ExportedResumeDocument,
): SentResumeSectionDiff | null {
  const before = indexByIdentity(asItems(sent[spec.section]), spec);
  const after = indexByIdentity(asItems(current[spec.section]), spec);
  const added: string[] = [];
  const removed: string[] = [];
  const changed: SentResumeChangedItem[] = [];
  for (const [key, item] of before) {
    const match = after.get(key);
    if (match === undefined) {
      removed.push(labelOf(item, spec));
    } else if (canonical(item) !== canonical(match)) {
      changed.push({ item: labelOf(match, spec), fields: differingFields(item, match) });
    }
  }
  for (const [key, item] of after) {
    if (!before.has(key)) added.push(labelOf(item, spec));
  }
  if (added.length === 0 && removed.length === 0 && changed.length === 0) return null;
  return { section: spec.section, added, removed, changed };
}

/**
 * Compara lo enviado con lo de hoy, por sección e ítem (D6). Pura: no lee nada ni usa el reloj
 * (`comparedAt` lo pone quien llama). Ignora `$schema` y `meta` (no son contenido y
 * `meta.lastModified` cambia siempre) y el orden de los ítems. Si cambia un campo de la identidad
 * de un ítem (por ejemplo la fecha de inicio de una experiencia), se ve como quitado y agregado.
 */
export function diffSentResume(
  sent: ExportedResumeDocument,
  current: ExportedResumeDocument,
  comparedAt: Date,
): SentResumeDiff {
  const sections: SentResumeSectionDiff[] = [];
  const basicsFields = differingFields(sent.basics as Item, current.basics as Item);
  if (basicsFields.length > 0) {
    sections.push({
      section: 'basics',
      added: [],
      removed: [],
      changed: [{ item: 'basics', fields: basicsFields }],
    });
  }
  for (const spec of LISTS) {
    const diff = diffList(spec, sent, current);
    if (diff !== null) sections.push(diff);
  }
  return { comparedAt: comparedAt.toISOString(), unchanged: sections.length === 0, sections };
}
