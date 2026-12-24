import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, API_BASE_URL, apiErrorMessage, HttpError, unwrap } from '@/shared/lib/api-client';
import type { AdminProfile } from '../shared/admin-types';
import { adminKeys, invalidate } from '../shared/use-admin-api';
import {
  buildApplyRequest,
  ENTITY_QUERY_KEYS,
  type ApplyTarget,
  type ApplyRequest,
} from './apply-translation';
import type { TranslationEstimate, TranslationProposal } from './translation-assist-text';

/** Referencia de un faltante tal como la espera la API. */
export type TranslationItemRef = ApplyTarget;

const itemsParam = (items: readonly TranslationItemRef[]): string =>
  items.map((item) => `${item.entity}:${item.id}:${item.field}`).join(',');

/**
 * Costo estimado de proponer (D10 y D15): no gasta nada. Solo corre con el diálogo abierto y se
 * pide siempre de nuevo, porque el tope y la caché cambian entre una apertura y otra.
 */
export function useTranslationEstimate(items: readonly TranslationItemRef[], enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'ai', 'translation-estimate', itemsParam(items)] as const,
    queryFn: async (): Promise<TranslationEstimate> =>
      unwrap(
        await api.GET('/api/admin/translations/estimate', {
          params: { query: { targetLocale: 'en', items: itemsParam(items) } },
        }),
      ),
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export interface ProposeVars {
  items: readonly TranslationItemRef[];
  regenerate?: boolean;
  /** Cerrar el diálogo aborta la petición (D15). */
  signal?: AbortSignal;
}

/** Pide la propuesta (dos muestras). Refresca el gasto del mes al terminar, salga como salga. */
export function useProposeTranslations() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ items, regenerate, signal }: ProposeVars): Promise<TranslationProposal> =>
      unwrap(
        await api.POST('/api/admin/translations/proposals', {
          body: {
            targetLocale: 'en',
            items: items.map(({ entity, id, field }) => ({ entity, id, field })),
            ...(regenerate ? { regenerate: true } : {}),
          },
          signal,
        }),
      ),
    onSettled: () => invalidate(client, adminKeys.aiUsage),
  });
}

async function send(request: ApplyRequest): Promise<void> {
  const response = await globalThis.fetch(`${API_BASE_URL}${request.path}`, {
    method: request.method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request.body),
  });
  if (response.ok) return;
  const payload: unknown = await response.json().catch(() => undefined);
  throw new HttpError(
    response.status,
    apiErrorMessage(payload) ?? 'No se pudo aplicar la traducción',
  );
}

export interface ApplyVars {
  target: ApplyTarget;
  source: string | string[];
  valueEn: string | string[];
}

/**
 * Aplica un campo con la escritura que ya existe (D16): nunca hay una ruta de escritura nueva. El
 * perfil base (`PUT` de reemplazo total) lee el perfil fresco antes de armar el cuerpo.
 */
export function useApplyTranslation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ target, source, valueEn }: ApplyVars): Promise<void> => {
      const profile: AdminProfile | undefined =
        target.entity === 'profile' ? unwrap(await api.GET('/api/admin/profile')) : undefined;
      await send(buildApplyRequest(target, source, valueEn, profile));
    },
    onSuccess: (_data, { target }) => {
      invalidate(client, ENTITY_QUERY_KEYS[target.entity]);
      // El aviso de faltantes sale del preview: se vuelve a pedir para que se actualice solo.
      invalidate(client, ['admin', 'preview']);
    },
  });
}
