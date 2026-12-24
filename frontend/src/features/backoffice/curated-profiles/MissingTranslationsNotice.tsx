import { Info, Languages, Sparkles } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import type { Locale } from '@/shared/i18n/locale';
import type { MissingTranslation, PreviewCuratedProfile } from '@/shared/types/portfolio';
import { es } from '../shared/admin-types';
import { editableText } from '../portada/language-form';
import { useLanguages } from '../portada/use-portada-api';
import { stateText } from '../integrations/ai-text';
import { useAiUsage } from '../integrations/use-ai-usage-api';
import { MAX_TRANSLATION_ITEMS, TRANSLATION_TEXT } from './translation-assist-text';
import { TranslationAssistDialog } from './TranslationAssistDialog';
import type { TranslationItemRef } from './use-translation-assist-api';

const ENTITY_LABELS: Record<MissingTranslation['entity'], string> = {
  curatedProfile: 'Perfil curado',
  profile: 'Perfil base',
  experience: 'Experiencias',
  skillCategory: 'Categorías de skills',
  project: 'Proyectos',
  repository: 'Repositorio',
  education: 'Educación',
  certification: 'Certificaciones',
  socialLink: 'Enlaces',
  language: 'Idiomas',
};

const ENTITY_ORDER = Object.keys(ENTITY_LABELS) as MissingTranslation['entity'][];

const FIELD_LABELS: Record<string, string> = {
  title: 'Título',
  headline: 'Titular',
  description: 'Descripción',
  roleType: 'Tipo de rol',
  summary: 'Resumen',
  'availability.modality': 'Disponibilidad: modalidad',
  'availability.contractType': 'Disponibilidad: contrato',
  'availability.startDate': 'Disponibilidad: inicio',
  role: 'Rol',
  highlights: 'Logros',
  name: 'Nombre',
  degree: 'Título académico',
  label: 'Etiqueta',
  nameI18n: 'Nombre mostrado',
  level: 'Nivel',
  detail: 'Detalle',
};

const fieldLabel = (field: string) => FIELD_LABELS[field] ?? field;

/** Nombre legible de la entidad si el preview la trae; si no, su id. */
function entityName(data: PreviewCuratedProfile, item: MissingTranslation): string {
  switch (item.entity) {
    case 'experience': {
      const found = data.experiences.find((experience) => experience.id === item.id);
      return found ? `${found.company} — ${found.role}` : item.id;
    }
    case 'project':
      return data.projects.find((project) => project.id === item.id)?.name ?? item.id;
    case 'repository':
      return data.repositories.find((repository) => repository.id === item.id)?.name ?? item.id;
    case 'education':
      return data.education.find((entry) => entry.id === item.id)?.institution ?? item.id;
    case 'certification':
      return data.certifications.find((cert) => cert.id === item.id)?.name ?? item.id;
    case 'socialLink':
      return data.socialLinks.find((link) => link.id === item.id)?.label ?? item.id;
    case 'curatedProfile':
      return data.title;
    case 'profile':
      return data.profile?.fullName ?? item.id;
    default:
      return item.id;
  }
}

/**
 * Nombre del idioma del perfil base: el preview no trae su id (no se agrega al
 * contrato público), así que sale de la lista del panel; si no cargó, el id.
 */
function LanguageName({ id }: { id: string }) {
  const languages = useLanguages();
  const found = languages.data?.find((language) => language.id === id);
  return <>{found ? es(editableText(found.nameI18n)) || found.name : id}</>;
}

interface MissingTranslationsNoticeProps {
  data: PreviewCuratedProfile | undefined;
  locale: Locale;
  /** El dato mostrado es del idioma anterior y el nuevo todavía carga. */
  pending: boolean;
  /** Perfil curado abierto: el diálogo de traducción se reinicia al cambiar de perfil. */
  curatedProfileId?: string;
  /** El constructor tiene cambios sin guardar: la IA lee lo guardado, así que no se propone (D14). */
  isDirty?: boolean;
}

/**
 * Informe de faltantes del preview (spec `curated-profile-builder`). Es
 * informativo: no bloquea guardar ni publicar. Mientras el preview carga muestra
 * un estado neutro para no confundir "no se comprobó" con "no falta nada".
 */
export function MissingTranslationsNotice({
  data,
  locale,
  pending,
  curatedProfileId,
  isDirty = false,
}: MissingTranslationsNoticeProps) {
  const lang = locale.toUpperCase();
  const usage = useAiUsage();
  const reasonId = useId();
  const [assistOpen, setAssistOpen] = useState(false);

  if (!data || pending) {
    return (
      <p
        data-testid="missing-translations"
        role="status"
        className="flex items-start gap-1.5 text-xs text-text-dim"
      >
        <Languages className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Comprobando traducciones en {lang}…
      </p>
    );
  }

  const missing = data.missingTranslations ?? [];
  if (missing.length === 0) {
    return (
      <p
        data-testid="missing-translations"
        role="status"
        className="flex items-start gap-1.5 text-xs text-text-dim"
      >
        <Languages className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Sin faltantes de traducción en {lang}
      </p>
    );
  }

  const groups = ENTITY_ORDER.map((entity) => ({
    entity,
    items: missing.filter((item) => item.entity === entity),
  })).filter((group) => group.items.length > 0);

  // La asistencia solo aparece con la IA encendida (con un error o cargando, tampoco): apagada, el
  // aviso queda igual que siempre (D14).
  const assist = usage.data?.enabled === true && locale === 'en';
  const blockedText =
    usage.data && (usage.data.state === 'EXHAUSTED' || usage.data.state === 'PROVIDER_BLOCKED')
      ? stateText(usage.data)
      : null;
  const reasons = [isDirty ? TRANSLATION_TEXT.dirty : null, blockedText].filter(
    (reason): reason is string => reason !== null,
  );
  // El preview nombra al perfil curado como `preview`: para el servidor es el id guardado (D14). Sin id
  // (un perfil nuevo, sin guardar) sus campos no se proponen.
  const orderedItems = groups.flatMap((group) =>
    group.items.flatMap<TranslationItemRef>(({ entity, id, field }) =>
      entity !== 'curatedProfile'
        ? [{ entity, id, field }]
        : curatedProfileId
          ? [{ entity, id: curatedProfileId, field }]
          : [],
    ),
  );

  return (
    <div
      data-testid="missing-translations"
      role="status"
      className="surface flex flex-col gap-2 px-3 py-2 text-xs"
    >
      <p className="flex items-start gap-1.5 font-medium">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {missing.length === 1
          ? `Falta 1 traducción en ${lang}`
          : `Faltan ${missing.length} traducciones en ${lang}`}
      </p>
      <p className="text-text-dim">
        Es solo un aviso: podés guardar y publicar igual. Donde falta, el perfil se muestra en
        español.
      </p>
      {groups.map((group) => (
        <div key={group.entity}>
          <p className="font-medium">{ENTITY_LABELS[group.entity]}</p>
          <ul className="list-disc pl-5 text-text-dim">
            {group.items.map((item) => (
              <li key={`${item.entity}:${item.id}:${item.field}`}>
                {item.entity === 'language' ? (
                  <LanguageName id={item.id} />
                ) : (
                  entityName(data, item)
                )}
                : {fieldLabel(item.field)}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {assist && (
        <div className="flex flex-col items-start gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={reasons.length > 0}
            aria-describedby={reasons.length > 0 ? reasonId : undefined}
            onClick={() => setAssistOpen(true)}
          >
            <Sparkles aria-hidden />
            {TRANSLATION_TEXT.button}
          </Button>
          {reasons.length > 0 && (
            <p id={reasonId} className="text-text-dim">
              {reasons.join('. ')}
            </p>
          )}
        </div>
      )}
      {assistOpen && (
        <TranslationAssistDialog
          key={curatedProfileId}
          items={orderedItems.slice(0, MAX_TRANSLATION_ITEMS)}
          total={orderedItems.length}
          onClose={() => setAssistOpen(false)}
        />
      )}
    </div>
  );
}
