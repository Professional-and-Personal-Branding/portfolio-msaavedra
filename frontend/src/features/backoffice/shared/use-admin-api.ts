import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/shared/components/ui/toast';
import { api, apiErrorMessage, HttpError, isHttpError, unwrap } from '@/shared/lib/api-client';
import type {
  AdminCuratedProfile,
  AdminExperience,
  AdminSkillCategory,
  AdminTheme,
  CreateCuratedProfileBody,
  CreateExperienceBody,
  CreateShareLinkBody,
  CreateSkillBody,
  UpdateSkillBody,
  CreateSkillCategoryBody,
  CuratedProfileHealth,
  CuratedProfileHealthSummary,
  CvConsistency,
  ProfileViews,
  ShareLink,
  UpdateCuratedProfileBody,
  UpdateExperienceBody,
} from './admin-types';
import {
  applyOrder,
  expectNoContent,
  useReorderMutation,
  type ReorderVars,
} from './use-reorder-mutation';
import { CONSISTENCY_KEY, invalidate } from './invalidate';
import { expectOk, useVisibilityMutation } from './use-visibility-mutation';

export { invalidate };

export const adminKeys = {
  experiences: ['admin', 'experiences'] as const,
  skillCategories: ['admin', 'skill-categories'] as const,
  curatedProfiles: ['admin', 'curated-profiles'] as const,
  themes: ['admin', 'themes'] as const,
  profile: ['admin', 'profile'] as const,
  profilePreview: (draftKey: string) => ['admin', 'profile-preview', draftKey] as const,
  languages: ['admin', 'languages'] as const,
  education: ['admin', 'education'] as const,
  certifications: ['admin', 'certifications'] as const,
  projects: ['admin', 'projects'] as const,
  featuredRepositories: ['admin', 'featured-repositories'] as const,
  socialLinks: ['admin', 'social-links'] as const,
  shareLinks: (profileId: string) => ['admin', 'share-links', profileId] as const,
  applications: ['admin', 'applications'] as const,
  applicationList: (status: string) => ['admin', 'applications', 'list', status] as const,
  applicationSummary: ['admin', 'applications', 'summary'] as const,
  jobPostings: ['admin', 'job-postings'] as const,
  jobPosting: (id: string) => ['admin', 'job-postings', 'one', id] as const,
  jobPostingSuggestion: (id: string) => ['admin', 'job-postings', 'suggestion', id] as const,
  baseCandidates: (id: string) => ['admin', 'curated-profiles', 'base-candidates', id] as const,
  consistency: CONSISTENCY_KEY,
  // La salud de los perfiles cuelga de la revisión: invalidar `consistency` invalida las dos.
  curatedProfilesHealth: [...CONSISTENCY_KEY, 'curated-profiles'] as const,
  curatedProfileHealth: (id: string) => [...CONSISTENCY_KEY, 'curated-profiles', id] as const,
  integrations: ['admin', 'integrations'] as const,
  aiUsage: ['admin', 'ai', 'usage'] as const,
  // El perfil entra en la clave (`'todos'` sin filtro): el Dashboard filtrado y el bloque Actividad
  // del constructor comparten caché (D6 y D8 de `add-dashboard-profile-filter`).
  analytics: (from: string, to: string, profileId?: string) =>
    ['admin', 'analytics', from, to, profileId ?? 'todos'] as const,
  preview: (draftKey: string, locale: string) => ['admin', 'preview', draftKey, locale] as const,
};

/** Aviso de éxito o de error para cada escritura (spec `admin-content-management`). */
export function notifySuccess(message: string): void {
  toast.success(message);
}

export function notifyError(error: unknown, fallback = 'No se pudo guardar'): void {
  // Un 401 lo explica el diálogo de reautenticación; «Unauthorized» no le dice nada al owner.
  if (isHttpError(error, 401)) return;
  toast.error(apiErrorMessage(error) ?? (error instanceof Error ? error.message : fallback));
}

// ── Experiencias ────────────────────────────────────────────────────────────
export function useExperiences() {
  return useQuery({
    queryKey: adminKeys.experiences,
    queryFn: async (): Promise<AdminExperience[]> =>
      unwrap(await api.GET('/api/admin/experiences')),
  });
}

export function useSaveExperience() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      body: CreateExperienceBody | UpdateExperienceBody;
    }) =>
      input.id !== undefined
        ? unwrap(
            await api.PATCH('/api/admin/experiences/{id}', {
              params: { path: { id: input.id } },
              body: input.body as UpdateExperienceBody,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/experiences', {
              body: input.body as CreateExperienceBody,
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.experiences),
  });
}

export function useDeleteExperience() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/experiences/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.experiences),
  });
}

// ── Skills ──────────────────────────────────────────────────────────────────
export function useSkillCategories() {
  return useQuery({
    queryKey: adminKeys.skillCategories,
    queryFn: async (): Promise<AdminSkillCategory[]> =>
      unwrap(await api.GET('/api/admin/skill-categories')),
  });
}

export function useSaveSkillCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string; body: CreateSkillCategoryBody }) =>
      input.id !== undefined
        ? unwrap(
            await api.PATCH('/api/admin/skill-categories/{id}', {
              params: { path: { id: input.id } },
              body: input.body,
            }),
          )
        : unwrap(await api.POST('/api/admin/skill-categories', { body: input.body })),
    onSuccess: () => invalidate(client, adminKeys.skillCategories),
  });
}

export function useDeleteSkillCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/skill-categories/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.skillCategories),
  });
}

export function useSaveSkill() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input:
        | { id: string; patch: UpdateSkillBody }
        | { id?: undefined; categoryId: string; create: CreateSkillBody },
    ) =>
      input.id !== undefined
        ? unwrap(
            await api.PATCH('/api/admin/skills/{id}', {
              params: { path: { id: input.id } },
              body: input.patch,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/skill-categories/{categoryId}/skills', {
              params: { path: { categoryId: input.categoryId } },
              body: input.create,
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.skillCategories),
  });
}

export function useDeleteSkill() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/skills/{id}', { params: { path: { id } } });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.skillCategories),
  });
}

// ── Perfiles curados ────────────────────────────────────────────────────────
/** Opciones de lectura de los diálogos de borrado (D2 de `add-safe-delete-with-impact`). */
export interface FreshReadOptions {
  enabled?: boolean;
  staleTime?: number;
}

export function useCuratedProfilesAdmin(options: FreshReadOptions = {}) {
  return useQuery({
    queryKey: adminKeys.curatedProfiles,
    queryFn: async (): Promise<AdminCuratedProfile[]> =>
      unwrap(await api.GET('/api/admin/curated-profiles')),
    ...options,
  });
}

export function useSaveCuratedProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input:
        | { id: string; body: UpdateCuratedProfileBody }
        | { id?: undefined; body: CreateCuratedProfileBody },
    ) =>
      input.id !== undefined
        ? unwrap(
            await api.PATCH('/api/admin/curated-profiles/{id}', {
              params: { path: { id: input.id } },
              body: input.body,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/curated-profiles', {
              body: input.body,
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.curatedProfiles),
  });
}

export function useDeleteCuratedProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/curated-profiles/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.curatedProfiles),
  });
}

/** Duplicar (add-curated-profile-lifecycle): la copia nace PRIVATE y no enumerada. */
export function useDuplicateCuratedProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<AdminCuratedProfile> =>
      unwrap(
        await api.POST('/api/admin/curated-profiles/{id}/duplicate', {
          params: { path: { id } },
          body: {},
        }),
      ),
    onSuccess: () => invalidate(client, adminKeys.curatedProfiles),
  });
}

/** Archivar o desarchivar: la fecha la pone el servidor, nunca el panel. */
export function useArchiveCuratedProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; archive: boolean }): Promise<AdminCuratedProfile> =>
      input.archive
        ? unwrap(
            await api.POST('/api/admin/curated-profiles/{id}/archive', {
              params: { path: { id: input.id } },
            }),
          )
        : unwrap(
            await api.POST('/api/admin/curated-profiles/{id}/unarchive', {
              params: { path: { id: input.id } },
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.curatedProfiles),
  });
}

// ── Temas y analítica ───────────────────────────────────────────────────────
export function useThemes() {
  return useQuery({
    queryKey: adminKeys.themes,
    queryFn: async (): Promise<AdminTheme[]> => unwrap(await api.GET('/api/admin/themes')),
    staleTime: 30 * 60 * 1000,
  });
}

export interface AnalyticsParams {
  from: string;
  to: string;
  /** Solo las visitas de este perfil; ausente = todos. */
  profileId?: string;
}

export function useAnalytics(
  { from, to, profileId }: AnalyticsParams,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: adminKeys.analytics(from, to, profileId),
    queryFn: async (): Promise<ProfileViews> =>
      unwrap(
        await api.GET('/api/admin/analytics/views', {
          params: { query: { from, to, profileId } },
        }),
      ),
    enabled: options.enabled ?? true,
  });
}

// ── Revisión del CV (add-cv-consistency-rules) ─────────────────────────────
// El panel está en español: sin locale el backend usaría el Accept-Language del navegador.
const fetchCvConsistency = async (): Promise<CvConsistency> =>
  unwrap(await api.GET('/api/admin/consistency', { params: { query: { locale: 'es' } } }));

/**
 * Hallazgos de consistencia. Con `staleTime: 0` y `refetchOnMount: 'always'` se vuelve a pedir cada
 * vez que se entra a la pantalla, porque el resultado depende de lo último que se editó.
 */
export function useCvConsistency() {
  return useQuery({
    queryKey: adminKeys.consistency,
    queryFn: fetchCvConsistency,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** Cuánto vale el reporte para el contador de Revisión: 5 minutos, o hasta la próxima escritura. */
const REVIEW_BADGE_STALE_MS = 5 * 60 * 1000;

/**
 * Contador de la navegación (D12 de `add-curated-profile-health`): la misma clave y el mismo
 * reporte que Revisión, con 5 minutos de vigencia. El shell no se vuelve a montar al navegar, así
 * que no repite la petición; `invalidate` la vuelve a pedir después de cada escritura de contenido.
 * Si falla no hay contador ni aviso.
 */
export function useReviewBadge() {
  return useQuery({
    queryKey: adminKeys.consistency,
    queryFn: fetchCvConsistency,
    staleTime: REVIEW_BADGE_STALE_MS,
  });
}

// ── Salud de los perfiles curados (add-curated-profile-health) ──────────────
/** Nivel y conteos de todos los perfiles: una sola petición para toda la lista. */
export function useCuratedProfilesHealth() {
  return useQuery({
    queryKey: adminKeys.curatedProfilesHealth,
    queryFn: async (): Promise<CuratedProfileHealthSummary[]> =>
      unwrap(
        await api.GET('/api/admin/consistency/curated-profiles', {
          params: { query: { locale: 'es' } },
        }),
      ),
  });
}

/** Salud de un perfil guardado; `undefined` (perfil sin guardar) no llama a la API. */
export function useCuratedProfileHealth(id: string | undefined) {
  return useQuery({
    queryKey: adminKeys.curatedProfileHealth(id ?? ''),
    queryFn: async (): Promise<CuratedProfileHealth> =>
      unwrap(
        await api.GET('/api/admin/consistency/curated-profiles/{id}', {
          params: { path: { id: id ?? '' }, query: { locale: 'es' } },
        }),
      ),
    enabled: id !== undefined,
  });
}

// ── Enlaces de seguimiento (add-share-links) ────────────────────────────────
/** Enlaces del perfil con sus aperturas; `undefined` (perfil sin guardar) no llama a la API. */
export function useShareLinks(profileId: string | undefined, options: FreshReadOptions = {}) {
  return useQuery({
    queryKey: adminKeys.shareLinks(profileId ?? ''),
    queryFn: async (): Promise<ShareLink[]> =>
      unwrap(
        await api.GET('/api/admin/curated-profiles/{id}/share-links', {
          params: { path: { id: profileId ?? '' } },
        }),
      ),
    ...options,
    enabled: profileId !== undefined && (options.enabled ?? true),
  });
}

export function useCreateShareLink(profileId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateShareLinkBody): Promise<ShareLink> =>
      unwrap(
        await api.POST('/api/admin/curated-profiles/{id}/share-links', {
          params: { path: { id: profileId } },
          body,
        }),
      ),
    onSuccess: () => invalidate(client, adminKeys.shareLinks(profileId)),
  });
}

export function useRenameShareLink(profileId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { linkId: string; label: string }): Promise<ShareLink> =>
      unwrap(
        await api.PATCH('/api/admin/curated-profiles/{id}/share-links/{linkId}', {
          params: { path: { id: profileId, linkId: input.linkId } },
          body: { label: input.label },
        }),
      ),
    onSuccess: () => invalidate(client, adminKeys.shareLinks(profileId)),
  });
}

export function useRevokeShareLink(profileId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (linkId: string): Promise<ShareLink> =>
      unwrap(
        await api.POST('/api/admin/curated-profiles/{id}/share-links/{linkId}/revoke', {
          params: { path: { id: profileId, linkId } },
        }),
      ),
    onSuccess: () => invalidate(client, adminKeys.shareLinks(profileId)),
  });
}

/** El enlace `LINKEDIN_POST` activo del perfil (lo crea si no hay); 409 si no es público. */
export function useLinkedInShareLink(profileId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ShareLink> =>
      unwrap(
        await api.POST('/api/admin/curated-profiles/{id}/share-links/linkedin', {
          params: { path: { id: profileId } },
        }),
      ),
    onSuccess: () => invalidate(client, adminKeys.shareLinks(profileId)),
  });
}

// ── Visibilidad y orden desde la fila (add-inline-visibility-and-reorder) ──
export function useSetExperienceVisibility() {
  return useVisibilityMutation({
    queryKey: adminKeys.experiences,
    request: async (id, visible) =>
      expectOk(
        await api.PATCH('/api/admin/experiences/{id}', {
          params: { path: { id } },
          // El PATCH es parcial: el tipo generado exige los campos con valor por omisión.
          body: { visible } as UpdateExperienceBody,
        }),
      ),
  });
}

/** Reordena las experiencias (el panel solo mueve las del mismo mes: D9). */
export function useReorderExperiences() {
  return useReorderMutation<AdminExperience[]>({
    queryKey: adminKeys.experiences,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/experiences/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}

export function useReorderSkillCategories() {
  return useReorderMutation<AdminSkillCategory[]>({
    queryKey: adminKeys.skillCategories,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/skill-categories/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}

/** Reordena las skills de UNA categoría: la caché es la de las categorías (D7). */
export function useReorderSkills() {
  return useReorderMutation<AdminSkillCategory[], ReorderVars & { categoryId: string }>({
    queryKey: adminKeys.skillCategories,
    request: async ({ categoryId, ids }) =>
      expectNoContent(
        await api.PUT('/api/admin/skill-categories/{categoryId}/skills/order', {
          params: { path: { categoryId } },
          body: { ids },
        }),
      ),
    apply: (categories, { categoryId, ids }) =>
      categories.map((category) =>
        category.id === categoryId
          ? { ...category, skills: applyOrder(category.skills, ids) }
          : category,
      ),
  });
}
