import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiErrorMessage, HttpError, unwrap } from '@/shared/lib/api-client';
import type {
  AdminProject,
  AdminRepository,
  AdminSocialLink,
  CreateProjectBody,
  CreateRepositoryBody,
  CreateSocialLinkBody,
  UpdateProjectBody,
  UpdateRepositoryBody,
  UpdateSocialLinkBody,
} from '../shared/admin-types';
import { adminKeys, invalidate } from '../shared/use-admin-api';
import { applyOrder, expectNoContent, useReorderMutation } from '../shared/use-reorder-mutation';
import { expectOk, useVisibilityMutation } from '../shared/use-visibility-mutation';

// ── Proyectos destacados ────────────────────────────────────────────────────
export function useProjects() {
  return useQuery({
    queryKey: adminKeys.projects,
    queryFn: async (): Promise<AdminProject[]> => unwrap(await api.GET('/api/admin/projects')),
  });
}

export function useSaveProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string; body: CreateProjectBody | UpdateProjectBody }) =>
      input.id
        ? unwrap(
            await api.PATCH('/api/admin/projects/{id}', {
              params: { path: { id: input.id } },
              body: input.body as UpdateProjectBody,
            }),
          )
        : unwrap(await api.POST('/api/admin/projects', { body: input.body as CreateProjectBody })),
    onSuccess: () => invalidate(client, adminKeys.projects),
  });
}

export function useDeleteProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/projects/{id}', { params: { path: { id } } });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.projects),
  });
}

// ── Repositorios destacados (add-featured-repositories) ─────────────────────
export function useRepositories() {
  return useQuery({
    queryKey: adminKeys.featuredRepositories,
    queryFn: async (): Promise<AdminRepository[]> =>
      unwrap(await api.GET('/api/admin/featured-repositories')),
  });
}

export function useSaveRepository() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      body: CreateRepositoryBody | UpdateRepositoryBody;
    }) =>
      input.id
        ? unwrap(
            await api.PATCH('/api/admin/featured-repositories/{id}', {
              params: { path: { id: input.id } },
              body: input.body as UpdateRepositoryBody,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/featured-repositories', {
              body: input.body as CreateRepositoryBody,
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.featuredRepositories),
  });
}

export function useDeleteRepository() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/featured-repositories/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.featuredRepositories),
  });
}

// ── Enlaces sociales ────────────────────────────────────────────────────────
export function useSocialLinks() {
  return useQuery({
    queryKey: adminKeys.socialLinks,
    queryFn: async (): Promise<AdminSocialLink[]> =>
      unwrap(await api.GET('/api/admin/social-links')),
  });
}

export function useSaveSocialLink() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      body: CreateSocialLinkBody | UpdateSocialLinkBody;
    }) =>
      input.id
        ? unwrap(
            await api.PATCH('/api/admin/social-links/{id}', {
              params: { path: { id: input.id } },
              body: input.body as UpdateSocialLinkBody,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/social-links', {
              body: input.body as CreateSocialLinkBody,
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.socialLinks),
  });
}

export function useDeleteSocialLink() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/social-links/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.socialLinks),
  });
}

// ── Visibilidad y orden desde la fila (add-inline-visibility-and-reorder) ──
export function useSetProjectVisibility() {
  return useVisibilityMutation({
    queryKey: adminKeys.projects,
    request: async (id, visible) =>
      expectOk(
        await api.PATCH('/api/admin/projects/{id}', {
          params: { path: { id } },
          // El PATCH es parcial: el tipo generado exige los campos con valor por omisión.
          body: { visible } as UpdateProjectBody,
        }),
      ),
  });
}

export function useReorderProjects() {
  return useReorderMutation<AdminProject[]>({
    queryKey: adminKeys.projects,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/projects/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}

export function useSetRepositoryVisibility() {
  return useVisibilityMutation({
    queryKey: adminKeys.featuredRepositories,
    request: async (id, visible) =>
      expectOk(
        await api.PATCH('/api/admin/featured-repositories/{id}', {
          params: { path: { id } },
          // El PATCH es parcial: el tipo generado exige los campos con valor por omisión.
          body: { visible } as UpdateRepositoryBody,
        }),
      ),
  });
}

export function useReorderRepositories() {
  return useReorderMutation<AdminRepository[]>({
    queryKey: adminKeys.featuredRepositories,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/featured-repositories/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}

export function useSetSocialLinkVisibility() {
  return useVisibilityMutation({
    queryKey: adminKeys.socialLinks,
    request: async (id, visible) =>
      expectOk(
        await api.PATCH('/api/admin/social-links/{id}', {
          params: { path: { id } },
          // El PATCH es parcial: el tipo generado exige los campos con valor por omisión.
          body: { visible } as UpdateSocialLinkBody,
        }),
      ),
  });
}

export function useReorderSocialLinks() {
  return useReorderMutation<AdminSocialLink[]>({
    queryKey: adminKeys.socialLinks,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/social-links/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}
