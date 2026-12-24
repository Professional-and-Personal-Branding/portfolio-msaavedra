import type {
  AdminCuratedProfile,
  AdminExperience,
  AdminSkillCategory,
  AdminTheme,
  ProfileViews,
} from '@/features/backoffice/shared/admin-types';
import type { components } from '@/shared/types/api';

/** Sesión vigente de las pruebas: vence lejos, para que el aviso de sesión por vencer no aparezca. */
export const ADMIN: components['schemas']['CurrentAdminResponse'] = {
  id: 'admin-1',
  email: 'admin@example.com',
  name: 'Ada Administradora',
  expiresAt: '2099-01-01T00:00:00.000Z',
};

export function makeAdminExperience(overrides: Partial<AdminExperience> = {}): AdminExperience {
  return {
    id: 'exp-1',
    company: 'Acme Corp',
    role: { es: 'Backend Senior', en: 'Senior Backend' },
    startDate: '2022-03',
    endDate: null,
    current: true,
    location: 'Remoto',
    summary: { es: 'Servicios de pagos.', en: 'Payment services.' },
    highlights: { es: ['Redujo latencia'], en: ['Reduced latency'] },
    technologies: ['TypeScript', 'NestJS'],
    tags: ['nodejs', 'nestjs'],
    sector: ['fintech'],
    order: 0,
    visible: true,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

export const ADMIN_EXPERIENCES: AdminExperience[] = [
  makeAdminExperience(),
  makeAdminExperience({
    id: 'exp-2',
    company: 'Globex',
    role: { es: 'Desarrollador Java', en: 'Java Developer' },
    startDate: '2019-01',
    endDate: '2022-02',
    current: false,
    technologies: ['Java'],
    tags: ['java'],
    order: 1,
  }),
  makeAdminExperience({
    id: 'exp-3',
    company: 'Initech',
    role: { es: 'Analista', en: 'Analyst' },
    startDate: '2016-01',
    endDate: '2018-12',
    current: false,
    tags: ['legacy'],
    visible: false,
    order: 2,
  }),
];

export const ADMIN_CATEGORIES: AdminSkillCategory[] = [
  {
    id: 'cat-1',
    name: { es: 'Lenguajes', en: 'Languages' },
    order: 0,
    skills: [
      { id: 'sk-1', categoryId: 'cat-1', name: 'TypeScript', tags: ['nodejs'], order: 0 },
      { id: 'sk-2', categoryId: 'cat-1', name: 'Java', tags: ['java'], order: 1 },
    ],
  },
  {
    id: 'cat-2',
    name: { es: 'Metodologías', en: 'Methodologies' },
    order: 1,
    skills: [{ id: 'sk-3', categoryId: 'cat-2', name: 'Scrum', tags: ['leadership'], order: 0 }],
  },
];

/**
 * Categorías para el constructor (change `add-builder-skill-project-overrides`): Kotlin matchea
 * por el tag `java`; React, en otra categoría, no comparte ningún tag con él.
 */
export const OVERRIDES_CATEGORIES: AdminSkillCategory[] = [
  {
    id: 'cat-lang',
    name: { es: 'Lenguajes', en: 'Languages' },
    order: 0,
    skills: [
      { id: 'sk-kotlin', categoryId: 'cat-lang', name: 'Kotlin', tags: ['java'], order: 0 },
      { id: 'sk-java', categoryId: 'cat-lang', name: 'Java', tags: ['java'], order: 1 },
    ],
  },
  {
    id: 'cat-front',
    name: { es: 'Frontend', en: 'Frontend' },
    order: 1,
    skills: [{ id: 'sk-react', categoryId: 'cat-front', name: 'React', tags: ['react'], order: 0 }],
  },
];

export function makeAdminCuratedProfile(
  overrides: Partial<AdminCuratedProfile> = {},
): AdminCuratedProfile {
  return {
    id: 'cp-1',
    slug: 'acme-backend',
    title: { es: 'Backend en Acme', en: 'Backend at Acme' },
    headline: { es: 'Titular', en: 'Headline' },
    description: null,
    roleType: { es: 'Backend', en: 'Backend' },
    techFocus: 'Node',
    filterTags: ['nodejs'],
    includeIds: [],
    excludeIds: [],
    themeId: 'theme-dark',
    themeOverrides: null,
    layout: 'classic',
    sectionsOrder: ['hero', 'stats', 'experience', 'skills', 'contact'],
    sectionsHidden: [],
    visibility: 'PUBLIC',
    accessToken: null,
    sourceJobPostingId: null,
    listed: true,
    archivedAt: null,
    views: 12,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

export const ADMIN_THEMES: AdminTheme[] = [
  {
    id: 'theme-dark',
    slug: 'modern-dark',
    name: 'Modern Dark',
    isPreset: true,
    tokens: {
      mode: 'dark',
      colors: {
        bg: '#0a0e1a',
        bgSoft: '#111827',
        card: '#161d2e',
        border: '#252d42',
        text: '#e8edf5',
        textMuted: '#94a3b8',
        accent: '#38bdf8',
        accent2: '#818cf8',
      },
      typography: { fontSans: 'Inter', fontHeading: 'Inter', scale: 'default' },
      layout: { radius: '16px', maxWidth: '1080px', density: 'comfortable' },
      effects: { animations: true, glassmorphism: true },
    },
  },
  {
    id: 'theme-elegant',
    slug: 'elegant',
    name: 'Elegant',
    isPreset: true,
    tokens: {
      mode: 'dark',
      colors: {
        bg: '#1a1814',
        bgSoft: '#221f1a',
        card: '#28241d',
        border: '#3a342a',
        text: '#f0ebe0',
        textMuted: '#b8ae9c',
        accent: '#c8a04e',
        accent2: '#e0c084',
      },
      typography: { fontSans: 'Georgia', fontHeading: 'Georgia', scale: 'default' },
      layout: { radius: '12px', maxWidth: '1000px', density: 'comfortable' },
      effects: { animations: true, glassmorphism: false },
    },
  },
];

export const ANALYTICS: ProfileViews = {
  from: '2026-08-10',
  to: '2026-09-08',
  total: 12,
  byProfile: [
    { profileId: 'cp-1', slug: 'acme-backend', views: 3 },
    { profileId: 'cp-all', slug: 'all', views: 9 },
  ],
  byLocale: [
    { locale: 'es', views: 8 },
    { locale: 'en', views: 4 },
  ],
  byDay: [
    { day: '2026-09-06', views: 1 },
    { day: '2026-09-07', views: 5 },
    { day: '2026-09-08', views: 2 },
  ],
  byReferrer: [
    { referrer: 'directo', views: 7 },
    { referrer: 'linkedin.com', views: 5 },
  ],
  byKind: [
    { kind: 'HUMAN', views: 12 },
    { kind: 'OWNER', views: 3 },
    { kind: 'BOT', views: 5 },
  ],
  byShareLink: [
    {
      shareLinkId: 'sl-acme',
      code: 'k7m2q9xw4t',
      label: 'Acme — RR. HH.',
      slug: 'acme-backend',
      portal: 'linkedin',
      revoked: false,
      views: 4,
    },
    {
      shareLinkId: 'sl-globex',
      code: 'n3p5r7s9v1',
      label: 'Globex',
      slug: 'all',
      portal: null,
      revoked: true,
      views: 2,
    },
  ],
  bySource: [
    { source: 'linkedin', views: 5 },
    { source: 'indeed', views: 3 },
  ],
  previous: { from: '2026-07-11', to: '2026-08-09', total: 8 },
};

export const EMPTY_ANALYTICS: ProfileViews = {
  from: '2026-08-10',
  to: '2026-09-08',
  total: 0,
  byProfile: [],
  byLocale: [],
  byDay: [],
  byReferrer: [],
  byKind: [
    { kind: 'HUMAN', views: 0 },
    { kind: 'OWNER', views: 0 },
    { kind: 'BOT', views: 0 },
  ],
  byShareLink: [],
  bySource: [],
  previous: { from: '2026-07-11', to: '2026-08-09', total: 0 },
};

// add-profile-content-admin: formación (educación y certificaciones).
type AdminEducationFixture = components['schemas']['AdminEducationResponse'];
type AdminCertificationFixture = components['schemas']['AdminCertificationResponse'];

export function makeAdminEducation(
  overrides: Partial<AdminEducationFixture> = {},
): AdminEducationFixture {
  return {
    id: 'edu-1',
    degree: { es: 'Ingeniería de Sistemas', en: 'Systems Engineering' },
    institution: 'Universidad Nacional',
    startDate: '2010-03',
    endDate: '2015-12',
    inProgress: false,
    order: 0,
    visible: true,
    ...overrides,
  };
}

export const ADMIN_EDUCATION: AdminEducationFixture[] = [
  makeAdminEducation(),
  makeAdminEducation({
    id: 'edu-2',
    degree: { es: 'Maestría en Arquitectura de Software' },
    institution: 'Instituto Tecnológico',
    startDate: '2024',
    endDate: null,
    inProgress: true,
    order: 1,
    visible: false,
  }),
];

export function makeAdminCertification(
  overrides: Partial<AdminCertificationFixture> = {},
): AdminCertificationFixture {
  return {
    id: 'cert-1',
    name: { es: 'Scrum Master', en: 'Scrum Master' },
    issuer: 'Scrum Alliance',
    year: '2021',
    verificationUrl: null,
    credentialId: null,
    expiresAt: null,
    order: 0,
    visible: true,
    ...overrides,
  };
}

export const ADMIN_CERTIFICATIONS: AdminCertificationFixture[] = [
  makeAdminCertification(),
  makeAdminCertification({
    id: 'cert-2',
    name: { es: 'Arquitecto Cloud', en: 'Cloud Architect' },
    issuer: 'Nube S.A.',
    year: null,
    order: 1,
  }),
];

// ── Proyectos destacados y enlaces sociales (add-profile-content-admin) ────
type AdminProjectFixture = components['schemas']['AdminProjectResponse'];
type AdminSocialLinkFixture = components['schemas']['AdminSocialLinkResponse'];

export function makeAdminProject(
  overrides: Partial<AdminProjectFixture> = {},
): AdminProjectFixture {
  return {
    id: 'proj-1',
    name: 'Portafolio Administrable',
    role: { es: 'Autor', en: 'Author' },
    period: '2026',
    summary: { es: 'Portafolio con perfiles curados.', en: 'Portfolio with curated profiles.' },
    technologies: ['NestJS', 'React'],
    tags: ['nodejs', 'react'],
    url: null,
    order: 0,
    visible: true,
    ...overrides,
  };
}

export const ADMIN_PROJECTS: AdminProjectFixture[] = [
  makeAdminProject(),
  makeAdminProject({
    id: 'proj-2',
    name: 'Bot de Pagos',
    role: { es: 'Líder técnico', en: 'Tech lead' },
    period: '2019-2020',
    technologies: ['Java'],
    tags: ['java'],
    url: 'https://github.com/acme/pagos',
    order: 1,
    visible: false,
  }),
];

type AdminRepositoryFixture = components['schemas']['AdminFeaturedRepositoryResponse'];
type AdminEvidenceFixture = components['schemas']['AdminRepositoryEvidenceResponse'];

/** Evidencia cruda verificada contra GitHub (change `add-github-code-evidence`). */
export function makeAdminEvidence(
  overrides: Partial<AdminEvidenceFixture> = {},
): AdminEvidenceFixture {
  return {
    status: 'OK',
    repoKey: 'ejemplo/reservas-api',
    stars: 12,
    primaryLanguage: 'Java',
    topics: ['spring-boot'],
    archived: false,
    movedTo: null,
    githubDescription: 'API de reservas (descripción en GitHub).',
    verifiedAt: '2026-11-16T10:00:00.000Z',
    changedAt: '2026-11-15T10:00:00.000Z',
    stale: false,
    ...overrides,
  };
}

export function makeAdminRepository(
  overrides: Partial<AdminRepositoryFixture> = {},
): AdminRepositoryFixture {
  return {
    id: 'repo-1',
    name: 'reservas-api',
    url: 'https://github.com/ejemplo/reservas-api',
    language: 'Java',
    description: { es: 'API de reservas.', en: 'Booking API.' },
    technologies: ['Spring Boot'],
    tags: ['java'],
    order: 0,
    visible: true,
    evidence: null,
    ...overrides,
  };
}

export const ADMIN_REPOSITORIES: AdminRepositoryFixture[] = [
  makeAdminRepository(),
  makeAdminRepository({
    id: 'repo-2',
    name: 'experimento-oculto',
    url: 'https://github.com/ejemplo/experimento-oculto',
    language: null,
    description: { es: 'Experimento sin publicar.', en: 'Unpublished experiment.' },
    technologies: [],
    tags: ['python'],
    order: 1,
    visible: false,
  }),
];

export function makeAdminSocialLink(
  overrides: Partial<AdminSocialLinkFixture> = {},
): AdminSocialLinkFixture {
  return {
    id: 'sl-1',
    platform: 'github',
    handle: 'ada',
    url: 'https://github.com/ada',
    label: { es: 'GitHub', en: 'GitHub' },
    description: { es: 'Código abierto', en: 'Open source' },
    stats: { repos: 67 },
    featured: true,
    order: 0,
    visible: true,
    ...overrides,
  };
}

export const ADMIN_SOCIAL_LINKS: AdminSocialLinkFixture[] = [
  makeAdminSocialLink(),
  makeAdminSocialLink({
    id: 'sl-2',
    platform: 'youtube',
    handle: 'ada-tv',
    url: 'https://youtube.com/@ada-tv',
    label: { es: 'YouTube', en: 'YouTube' },
    description: null,
    stats: null,
    featured: false,
    order: 1,
    visible: false,
  }),
];

// ── Revisión del CV (add-cv-consistency-rules) ─────────────────────────────
type CvConsistencyFixture = components['schemas']['CvConsistencyResponse'];
type CvIssueFixture = components['schemas']['CvIssueResponse'];

export function makeCvIssue(overrides: Partial<CvIssueFixture> = {}): CvIssueFixture {
  return {
    code: 'profile.years-mismatch',
    severity: 'warning',
    entityType: 'profile',
    entityId: 'profile-1',
    entityLabel: 'Ada Administradora',
    field: 'yearsOfExperience',
    message:
      'Declarás 10 años de experiencia, pero las experiencias cargadas suman 8 años y 7 meses.',
    params: { declared: 10, months: 103, years: 8, remainderMonths: 7 },
    ...overrides,
  };
}

/** Un hallazgo por severidad, sobre entidades distintas. */
export const CV_ISSUES: CvIssueFixture[] = [
  makeCvIssue({
    code: 'date.end-before-start',
    severity: 'error',
    entityType: 'experience',
    entityId: 'exp-2',
    entityLabel: 'Globex',
    field: 'endDate',
    message: 'La fecha de fin (2018-05) es anterior a la de inicio (2019-01).',
    params: { start: '2019-01', end: '2018-05' },
  }),
  makeCvIssue(),
  makeCvIssue({
    code: 'i18n.missing-translation',
    entityType: 'experience',
    entityId: 'exp-1',
    entityLabel: 'Acme Corp',
    field: 'summary',
    message: 'Falta el texto en inglés de summary.',
    params: { locale: 'en' },
  }),
  makeCvIssue({
    code: 'certification.expired',
    severity: 'info',
    entityType: 'certification',
    entityId: 'cert-1',
    entityLabel: 'Scrum Master',
    field: 'expiresAt',
    message: 'Venció en 2025-12: el sitio la muestra como «Vencida».',
    params: { expiresAt: '2025-12' },
  }),
];

export function makeCvConsistency(
  overrides: Partial<CvConsistencyFixture> = {},
): CvConsistencyFixture {
  const issues = overrides.issues ?? CV_ISSUES;
  return {
    asOf: '2026-11',
    experience: { declaredYears: 10, derivedMonths: 103 },
    summary: {
      error: issues.filter((i) => i.severity === 'error').length,
      warning: issues.filter((i) => i.severity === 'warning').length,
      info: issues.filter((i) => i.severity === 'info').length,
    },
    issues,
    ...overrides,
  };
}

// add-curated-profile-health: salud «Antes de publicar» de un perfil curado.
type HealthFixture = components['schemas']['CuratedProfileHealthResponse'];
type HealthSummaryFixture = components['schemas']['CuratedProfileHealthSummaryResponse'];
type HealthCheckFixture = components['schemas']['CuratedProfileHealthCheckResponse'];

export function makeHealthCheck(overrides: Partial<HealthCheckFixture> = {}): HealthCheckFixture {
  return {
    code: 'curated.unmatched-filter-tag',
    severity: 'warning',
    entityType: 'curatedProfile',
    entityId: 'cp-1',
    entityLabel: 'acme-backend',
    field: 'filterTags',
    message: 'El tag «cobol» no coincide con ninguna experiencia ni skill.',
    params: { tag: 'cobol' },
    ...overrides,
  };
}

/** Un perfil listo: sin hallazgos. */
export function makeHealth(overrides: Partial<HealthFixture> = {}): HealthFixture {
  const checks = overrides.checks ?? [];
  const count = (severity: HealthCheckFixture['severity']) =>
    checks.filter((check) => check.severity === severity).length;
  const missing = (locale: string) =>
    checks.filter(
      (check) => check.code === 'i18n.missing-translation' && check.params.locale === locale,
    ).length;
  const level = count('error') > 0 ? 'error' : count('warning') > 0 ? 'warning' : 'ok';
  return {
    id: 'cp-1',
    slug: 'acme-backend',
    level,
    asOf: '2026-12',
    summary: { error: count('error'), warning: count('warning'), info: count('info') },
    checks,
    humanViews30d: 4,
    activeShareLinks: 1,
    translations: { es: missing('es'), en: missing('en') },
    ...overrides,
  };
}

export function makeHealthSummary(
  overrides: Partial<HealthSummaryFixture> = {},
): HealthSummaryFixture {
  return {
    id: 'cp-1',
    slug: 'acme-backend',
    level: 'ok',
    summary: { error: 0, warning: 0, info: 0 },
    ...overrides,
  };
}
