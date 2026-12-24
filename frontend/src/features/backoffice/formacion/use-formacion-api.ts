import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiErrorMessage, HttpError, unwrap } from '@/shared/lib/api-client';
import type {
  AdminCertification,
  AdminEducation,
  CreateCertificationBody,
  CreateEducationBody,
  UpdateCertificationBody,
  UpdateEducationBody,
} from '../shared/admin-types';
import { adminKeys, invalidate } from '../shared/use-admin-api';
import { applyOrder, expectNoContent, useReorderMutation } from '../shared/use-reorder-mutation';
import { expectOk, useVisibilityMutation } from '../shared/use-visibility-mutation';

// ── Educación ───────────────────────────────────────────────────────────────
export function useEducation() {
  return useQuery({
    queryKey: adminKeys.education,
    queryFn: async (): Promise<AdminEducation[]> => unwrap(await api.GET('/api/admin/education')),
  });
}

export function useSaveEducation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string; body: CreateEducationBody | UpdateEducationBody }) =>
      input.id
        ? unwrap(
            await api.PATCH('/api/admin/education/{id}', {
              params: { path: { id: input.id } },
              body: input.body as UpdateEducationBody,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/education', { body: input.body as CreateEducationBody }),
          ),
    onSuccess: () => invalidate(client, adminKeys.education),
  });
}

export function useDeleteEducation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/education/{id}', { params: { path: { id } } });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.education),
  });
}

// ── Certificaciones ─────────────────────────────────────────────────────────
export function useCertifications() {
  return useQuery({
    queryKey: adminKeys.certifications,
    queryFn: async (): Promise<AdminCertification[]> =>
      unwrap(await api.GET('/api/admin/certifications')),
  });
}

export function useSaveCertification() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      body: CreateCertificationBody | UpdateCertificationBody;
    }) =>
      input.id
        ? unwrap(
            await api.PATCH('/api/admin/certifications/{id}', {
              params: { path: { id: input.id } },
              body: input.body as UpdateCertificationBody,
            }),
          )
        : unwrap(
            await api.POST('/api/admin/certifications', {
              body: input.body as CreateCertificationBody,
            }),
          ),
    onSuccess: () => invalidate(client, adminKeys.certifications),
  });
}

export function useDeleteCertification() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/certifications/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.certifications),
  });
}

// ── Visibilidad y orden desde la fila (add-inline-visibility-and-reorder) ──
export function useSetEducationVisibility() {
  return useVisibilityMutation({
    queryKey: adminKeys.education,
    request: async (id, visible) =>
      expectOk(
        await api.PATCH('/api/admin/education/{id}', {
          params: { path: { id } },
          // El PATCH es parcial: el tipo generado exige los campos con valor por omisión.
          body: { visible } as UpdateEducationBody,
        }),
      ),
  });
}

export function useReorderEducation() {
  return useReorderMutation<AdminEducation[]>({
    queryKey: adminKeys.education,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/education/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}

export function useSetCertificationVisibility() {
  return useVisibilityMutation({
    queryKey: adminKeys.certifications,
    request: async (id, visible) =>
      expectOk(
        await api.PATCH('/api/admin/certifications/{id}', {
          params: { path: { id } },
          // El PATCH es parcial: el tipo generado exige los campos con valor por omisión.
          body: { visible } as UpdateCertificationBody,
        }),
      ),
  });
}

export function useReorderCertifications() {
  return useReorderMutation<AdminCertification[]>({
    queryKey: adminKeys.certifications,
    request: async ({ ids }) =>
      expectNoContent(await api.PUT('/api/admin/certifications/order', { body: { ids } })),
    apply: (list, { ids }) => applyOrder(list, ids),
  });
}
