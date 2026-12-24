import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiErrorMessage, HttpError, unwrap } from '@/shared/lib/api-client';
import type {
  Application,
  ApplicationStatus,
  ApplicationSummary,
  CreateApplicationBody,
  RegisterApplicationBody,
  RegisterApplicationResult,
  SentSnapshot,
  UpdateApplicationBody,
} from '../shared/admin-types';
import { adminKeys, invalidate, type FreshReadOptions } from '../shared/use-admin-api';
import { statusQuery } from './application-status';

/** Lista filtrada por estados; `undefined` trae todas. */
export function useApplications(
  statuses: readonly ApplicationStatus[] | undefined,
  options: FreshReadOptions = {},
) {
  const status = statusQuery(statuses);
  return useQuery({
    queryKey: adminKeys.applicationList(status ?? 'todas'),
    queryFn: async (): Promise<Application[]> =>
      unwrap(
        await api.GET('/api/admin/applications', {
          params: { query: status ? { status } : {} },
        }),
      ),
    ...options,
  });
}

/**
 * Versión enviada de una postulación y su comparación con el perfil de hoy (D6 de
 * `add-sent-profile-snapshot`). Solo lee; sin reintentos: un error muestra «Reintentar». Cuelga de
 * `adminKeys.applications`, así que se invalida con cualquier cambio de postulaciones.
 */
export function useSentSnapshot(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...adminKeys.applications, 'sent-snapshot', id] as const,
    queryFn: async (): Promise<SentSnapshot> =>
      unwrap(
        await api.GET('/api/admin/applications/{id}/sent-snapshot', {
          params: { path: { id } },
        }),
      ),
    retry: false,
    ...options,
  });
}

/** Conteo por estado de hoy (no depende de ningún rango de fechas). */
export function useApplicationSummary() {
  return useQuery({
    queryKey: adminKeys.applicationSummary,
    queryFn: async (): Promise<ApplicationSummary> =>
      unwrap(await api.GET('/api/admin/applications/summary')),
  });
}

export function useSaveApplication() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input:
        | { id: string; body: UpdateApplicationBody }
        | { id?: undefined; body: CreateApplicationBody },
    ): Promise<Application> =>
      input.id !== undefined
        ? unwrap(
            await api.PATCH('/api/admin/applications/{id}', {
              params: { path: { id: input.id } },
              body: input.body,
            }),
          )
        : unwrap(await api.POST('/api/admin/applications', { body: input.body })),
    onSuccess: () => invalidate(client, adminKeys.applications),
  });
}

/**
 * Registro en un paso (D1): sin reintentos automáticos; un 401 no se reenvía (change 5) y al
 * volver a pulsar sale la misma `registrationKey`, así que el servidor no duplica nada.
 */
export function useRegisterApplication() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: RegisterApplicationBody): Promise<RegisterApplicationResult> =>
      unwrap(await api.POST('/api/admin/applications/register', { body })),
    retry: false,
    onSuccess: () => invalidate(client, adminKeys.applications),
  });
}

export function useDeleteApplication() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/admin/applications/{id}', {
        params: { path: { id } },
      });
      if (result.error)
        throw new HttpError(
          result.response.status,
          apiErrorMessage(result.error) ?? 'No se pudo borrar',
        );
    },
    onSuccess: () => invalidate(client, adminKeys.applications),
  });
}
