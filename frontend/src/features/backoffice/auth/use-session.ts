import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useCallback } from 'react';
import { SESSION_QUERY_KEY } from '@/app/query-client';
import { api, isHttpError, unwrap } from '@/shared/lib/api-client';
import type { components } from '@/shared/types/api';
import { useDraftRecoveryStore } from '../curated-profiles/draft-recovery-store';
import { useReauthStore } from './reauth-store';

/** El administrador de `GET /api/auth/me`: suma `expiresAt`, el vencimiento de la sesión. */
export type Admin = components['schemas']['CurrentAdminResponse'];

export interface Credentials {
  email: string;
  password: string;
}

/**
 * Estado de sesión del backoffice: se deriva de `GET /api/auth/me`, nunca de
 * un token guardado en el cliente (spec `admin-backoffice-shell`).
 */
export function useSession(): UseQueryResult<Admin> {
  const query = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => unwrap(await api.GET('/api/auth/me')),
    retry: false,
    staleTime: 60_000,
    gcTime: 0,
  });
  // Una recarga de `/me` que vuelve 401 (sesión revocada o vencida) deja en la caché el
  // administrador anterior; sin esto el panel seguiría montado. Se oculta el dato para que
  // `RequireSession` decida: reautenticar en el lugar o mandar al login (spec `admin-backoffice-shell`).
  if (isHttpError(query.error, 401)) return { ...query, data: undefined } as UseQueryResult<Admin>;
  return query;
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credentials: Credentials) =>
      unwrap(await api.POST('/api/auth/login', { body: credentials })),
    onSuccess: () => {
      // La cookie ya está puesta. `/me` trae además `expiresAt`, que el login no devuelve: se
      // vuelve a pedir en lugar de sembrarlo con `data.user` (un `GET` más por login).
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
}

export type ChangePasswordBody = components['schemas']['ChangePasswordDto'];

/**
 * Cambia la contraseña del administrador. El servidor reemplaza la cookie de sesión y revoca las
 * demás: el administrador no cambia, pero sí el vencimiento, así que `/me` se vuelve a pedir y el
 * aviso de sesión por vencer se reprograma.
 */
export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: ChangePasswordBody) =>
      unwrap(await api.POST('/api/auth/password', { body })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
}

export function useLogout(): { logout: () => Promise<void>; isPending: boolean } {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () => {
      await api.POST('/api/auth/logout');
    },
    onSettled: () => {
      // Sin sesión no sobreviven ni la reautenticación ni la copia de un borrador (D8).
      useReauthStore.getState().reset();
      useDraftRecoveryStore.getState().clear();
      // Aunque el logout falle, en el cliente la sesión se descarta.
      // `resetQueries` (y no `clear`) porque además de vaciar la caché avisa a
      // los componentes montados, que vuelven a preguntar por la sesión.
      void queryClient.resetQueries();
    },
  });

  const logout = useCallback(async () => {
    await mutation.mutateAsync().catch(() => undefined);
  }, [mutation]);

  return { logout, isPending: mutation.isPending };
}
