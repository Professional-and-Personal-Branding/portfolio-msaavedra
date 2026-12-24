import type { AdminProfile } from '@/features/backoffice/shared/admin-types';
import type {
  TranslationCandidate,
  TranslationEstimate,
  TranslationProposal,
  TranslationProposalItem,
} from '@/features/backoffice/curated-profiles/translation-assist-text';

const OK = { ok: true, detail: [], extra: [] };

/** Chequeos del juez que pasan todos; cada test pisa el que quiere hacer fallar. */
export const PASSING_CHECKS: TranslationCandidate['checks'] = {
  present: OK,
  figures: OK,
  terms: OK,
  shape: OK,
};

export function makeCandidate(overrides: Partial<TranslationCandidate> = {}): TranslationCandidate {
  return {
    sample: 1,
    selected: true,
    value: 'Led 30 people with CI/CD since 2019.',
    checks: PASSING_CHECKS,
    ...overrides,
  };
}

export function makeEstimate(overrides: Partial<TranslationEstimate> = {}): TranslationEstimate {
  return {
    targetLocale: 'en',
    samples: 2,
    cachedSamples: 0,
    maxUsd: 0.0102,
    remainingUsd: 9.5,
    fits: true,
    items: [
      {
        entity: 'experience',
        id: 'exp-1',
        field: 'summary',
        kind: 'text',
        label: 'Experiencias · Resumen',
        name: 'Acme Corp — Senior Backend',
      },
    ],
    skipped: [],
    ...overrides,
  };
}

export function makeProposalItem(
  overrides: Partial<TranslationProposalItem> = {},
): TranslationProposalItem {
  return {
    entity: 'experience',
    id: 'exp-1',
    field: 'summary',
    kind: 'text',
    label: 'Experiencias · Resumen',
    name: 'Acme Corp — Senior Backend',
    source: 'Lideré 30 personas con CI/CD desde 2019.',
    outcome: 'winner',
    candidates: [makeCandidate()],
    ...overrides,
  };
}

export function makeProposal(overrides: Partial<TranslationProposal> = {}): TranslationProposal {
  return {
    targetLocale: 'en',
    samples: [
      {
        sample: 1,
        aiRunId: 'r1',
        status: 'SUCCEEDED',
        cached: false,
        failureKind: null,
        failureMessage: null,
      },
      {
        sample: 2,
        aiRunId: 'r2',
        status: 'SUCCEEDED',
        cached: false,
        failureKind: null,
        failureMessage: null,
      },
    ],
    items: [makeProposalItem()],
    skipped: [],
    costUsd: 0.0004,
    ...overrides,
  };
}

/** Perfil base para las pruebas del `PUT` de reemplazo (modalidad sin inglés). */
export function makeAdminProfile(overrides: Partial<AdminProfile> = {}): AdminProfile {
  return {
    id: 'pf-1',
    fullName: 'Ada Ejemplo',
    headline: { es: 'Ingeniera de software', en: 'Software engineer' },
    summary: { es: 'Resumen guardado.', en: 'Saved summary.' },
    location: 'Santa Cruz',
    timezone: 'GMT-4',
    email: 'ada@example.com',
    phone: null,
    yearsOfExperience: 12,
    availability: { modality: { es: 'Remoto' }, contractType: null, startDate: null },
    ...overrides,
  };
}
