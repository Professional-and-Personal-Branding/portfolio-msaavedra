import { isMissingTranslation, LocalizedField } from '../../../shared/domain/i18n';
import type {
  TranslationTaskField,
  TranslationTaskSource,
} from '../../ai/application/tasks/translation-propose-en.task';
import { collectProtectedTerms } from '../domain/protected-terms';
import {
  fieldLabel,
  findTranslatableField,
  TranslatableEntity,
} from '../domain/translatable-fields';
import type { TranslationValue } from '../domain/translation-judge';
import type { TranslationContent } from './translation-content.loader';
import type {
  TranslationItemRef,
  TranslationRequestItem,
  TranslationSkippedItem,
  TranslationSkipReason,
} from './translation-assist.output';

/** Un ítem pedido que sigue faltando: lo que viaja a la tarea y lo que vuelve al cliente. */
export interface ResolvedTranslationItem extends TranslationItemRef {
  /** Índice opaco que viaja al modelo en lugar del id (D3): `c1`, `c2`… */
  readonly ref: string;
  readonly context: string;
  readonly source: TranslationValue;
  /** Términos protegidos presentes en el original (D6). */
  readonly keep: string[];
}

export interface ResolvedTranslation {
  readonly items: ResolvedTranslationItem[];
  readonly skipped: TranslationSkippedItem[];
}

interface EntityView {
  readonly fields: Readonly<Record<string, LocalizedField>>;
  readonly name: string;
  readonly ownNames: readonly string[];
}

const esOf = (value: LocalizedField): string => {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(' ');
  const text = (value as { es?: string | string[] }).es;
  return Array.isArray(text) ? text.join(' ') : (text ?? '');
};

/**
 * Los campos bilingües de cada entidad, con las mismas claves que `detectMissingTranslations` (un
 * spec lo comprueba contra el catálogo), su nombre para la interfaz y sus nombres propios (D6).
 */
function viewOf(
  content: TranslationContent,
  entity: TranslatableEntity,
  id: string,
): EntityView | null {
  const profileName = content.profile ? [content.profile.fullName] : [];
  switch (entity) {
    case 'curatedProfile': {
      const found = content.curatedProfiles.find((item) => item.id === id);
      return found
        ? {
            fields: {
              title: found.title,
              headline: found.headline,
              description: found.description,
              roleType: found.roleType,
            },
            name: esOf(found.title),
            ownNames: profileName,
          }
        : null;
    }
    case 'profile': {
      const profile = content.profile;
      return profile && profile.id === id
        ? {
            fields: {
              headline: profile.headline,
              summary: profile.summary,
              'availability.modality': profile.availability.modality,
              'availability.contractType': profile.availability.contractType,
              'availability.startDate': profile.availability.startDate,
            },
            name: profile.fullName,
            ownNames: profileName,
          }
        : null;
    }
    case 'language': {
      const found = content.profile?.languages.find((item) => item.id === id);
      return found
        ? {
            fields: { nameI18n: found.nameI18n, level: found.level, detail: found.detail },
            name: esOf(found.nameI18n) || found.name,
            ownNames: [],
          }
        : null;
    }
    case 'experience': {
      const found = content.experiences.find((item) => item.id === id);
      return found
        ? {
            fields: { role: found.role, summary: found.summary, highlights: found.highlights },
            name: `${found.company} — ${esOf(found.role)}`,
            ownNames: [found.company],
          }
        : null;
    }
    case 'skillCategory': {
      const found = content.skillCategories.find((item) => item.id === id);
      return found ? { fields: { name: found.name }, name: esOf(found.name), ownNames: [] } : null;
    }
    case 'project': {
      const found = content.projects.find((item) => item.id === id);
      return found
        ? {
            fields: { role: found.role, summary: found.summary },
            name: found.name,
            ownNames: [found.name],
          }
        : null;
    }
    case 'repository': {
      const found = content.repositories.find((item) => item.id === id);
      return found
        ? {
            fields: { description: found.description },
            name: found.name,
            ownNames: [found.name],
          }
        : null;
    }
    case 'education': {
      const found = content.education.find((item) => item.id === id);
      return found
        ? {
            fields: { degree: found.degree },
            name: found.institution,
            ownNames: [found.institution],
          }
        : null;
    }
    case 'certification': {
      const found = content.certifications.find((item) => item.id === id);
      return found
        ? {
            fields: { name: found.name },
            name: esOf(found.name),
            ownNames: [found.issuer],
          }
        : null;
    }
    case 'socialLink': {
      const found = content.socialLinks.find((item) => item.id === id);
      return found
        ? {
            fields: { label: found.label, description: found.description },
            name: esOf(found.label),
            ownNames: [],
          }
        : null;
    }
  }
}

/** Nombres de skills, tags y tecnologías del CV (D6, punto 1). */
export function termCatalog(content: TranslationContent): string[] {
  return [
    ...content.skillCategories.flatMap((category) => category.skills.map((skill) => skill.name)),
    ...content.experiences.flatMap((item) => [...item.tags, ...item.technologies]),
    ...content.projects.flatMap((item) => [...item.tags, ...item.technologies]),
    ...content.repositories.flatMap((item) => [...item.tags]),
  ];
}

/** Por qué un ítem pedido no se traduce, o `null` si sigue faltando el inglés (D9). */
function skipReason(value: LocalizedField): TranslationSkipReason | null {
  if (typeof value === 'string' || Array.isArray(value)) return 'legacy-plain';
  if (value == null) return 'no-source';
  if (isMissingTranslation(value, 'en')) return null;
  const { es, en } = value as { es?: string | string[]; en?: string | string[] };
  const blank = (item: string | string[] | undefined): boolean =>
    item === undefined ||
    (typeof item === 'string' ? item.trim() === '' : item.every((entry) => entry.trim() === ''));
  return blank(es) && blank(en) ? 'no-source' : 'not-missing';
}

const keyOf = (item: TranslationRequestItem): string =>
  `${item.entity}\u0000${item.id}\u0000${item.field}`;

/**
 * De los ítems pedidos y lo guardado arma los ítems a traducir (con su `ref` opaco, en el orden
 * pedido) y los que se omiten con su motivo: `not-found`, `not-missing`, `no-source` o
 * `legacy-plain`. Los pedidos repetidos cuentan una vez. No llama a nada: es puro.
 */
export function resolveTranslationItems(
  content: TranslationContent,
  requested: readonly TranslationRequestItem[],
): ResolvedTranslation {
  const catalog = termCatalog(content);
  const items: ResolvedTranslationItem[] = [];
  const skipped: TranslationSkippedItem[] = [];
  const seen = new Set<string>();

  for (const request of requested) {
    if (seen.has(keyOf(request))) continue;
    seen.add(keyOf(request));
    const spec = findTranslatableField(request.entity, request.field);
    const view = viewOf(content, request.entity, request.id);
    if (!spec || !view || !Object.prototype.hasOwnProperty.call(view.fields, request.field)) {
      skipped.push({ ...request, reason: 'not-found' });
      continue;
    }
    const value = view.fields[request.field];
    const reason = skipReason(value);
    if (reason) {
      skipped.push({ ...request, reason });
      continue;
    }
    const es = (value as { es?: string | string[] }).es;
    const source: TranslationValue =
      spec.kind === 'list'
        ? (Array.isArray(es) ? es : []).map((item) => item.trim())
        : typeof es === 'string'
          ? es.trim()
          : '';
    items.push({
      entity: request.entity,
      id: request.id,
      field: request.field,
      kind: spec.kind,
      label: fieldLabel(request.entity, request.field),
      name: view.name,
      ref: `c${items.length + 1}`,
      context: spec.context,
      source,
      keep: collectProtectedTerms(
        catalog,
        view.ownNames,
        typeof source === 'string' ? source : source.join('\n'),
      ),
    });
  }
  return { items, skipped };
}

/** La entrada de la tarea para una muestra: solo `ref`, rótulo fijo, tipo, original y términos. */
export function toTaskSource(
  items: readonly ResolvedTranslationItem[],
  sample: 1 | 2,
): TranslationTaskSource {
  return {
    sample,
    fields: items.map((item): TranslationTaskField => ({
      ref: item.ref,
      context: item.context,
      kind: item.kind,
      ...(typeof item.source === 'string' ? { text: item.source } : { items: item.source }),
      keep: item.keep,
    })),
  };
}
