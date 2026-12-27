import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/shared/components/ui/toast';
import { apiErrorMessage, HttpError, isHttpError } from '@/shared/lib/api-client';
import { invalidate } from './invalidate';

/** Clave común de todos los guardados de orden: `useReorderPending` cuenta los que están en vuelo. */
export const REORDER_MUTATION_KEY = ['admin', 'reorder'] as const;

/**
 * Hay un guardado de orden pendiente en la pantalla (en vuelo o retenido por la reautenticación):
 * mientras tanto ningún **Mover** puede activarse (D7 de `add-inline-visibility-and-reorder`).
 */
export function useReorderPending(): boolean {
  return useIsMutating({ mutationKey: REORDER_MUTATION_KEY }) > 0;
}

/** Aplica el orden nuevo a una lista: cada ítem queda con `order` igual a su posición. */
export function applyOrder<T extends { id: string; order: number }>(
  list: readonly T[],
  ids: readonly string[],
): T[] {
  const byId = new Map(list.map((item) => [item.id, item]));
  const ordered = ids.flatMap((id, index) => {
    const item = byId.get(id);
    return item ? [{ ...item, order: index }] : [];
  });
  const known = new Set(ids);
  return [...ordered, ...list.filter((item) => !known.has(item.id))];
}

/** Variables del guardado: los ids de la lista completa en el orden nuevo. */
export interface ReorderVars {
  ids: string[];
}

interface ReorderOptions<TData, TVars extends ReorderVars> {
  queryKey: readonly unknown[];
  /** El `PUT …/order` con los ids de la lista completa; lanza `HttpError` si no es 2xx. */
  request: (vars: TVars) => Promise<void>;
  /** Cómo queda la caché con el orden nuevo. */
  apply: (data: TData, vars: TVars) => TData;
}

/**
 * Guardado optimista del orden (D7): la caché se reordena de inmediato y vuelve atrás si el `PUT`
 * falla, con el aviso «No se pudo guardar el orden». Un 422 (la lista cambió en otra pestaña)
 * lo dice y la invalidación final vuelve a pedirla. Reenviar el mismo `PUT` es idempotente, así
 * que el middleware de reautenticación puede hacerlo.
 */
export function useReorderMutation<TData, TVars extends ReorderVars = ReorderVars>({
  queryKey,
  request,
  apply,
}: ReorderOptions<TData, TVars>) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: REORDER_MUTATION_KEY,
    mutationFn: request,
    onMutate: async (vars: TVars) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<TData>(queryKey);
      if (previous !== undefined) client.setQueryData<TData>(queryKey, apply(previous, vars));
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous !== undefined) client.setQueryData(queryKey, context.previous);
      // Un 401 lo explica el diálogo de reautenticación.
      if (isHttpError(error, 401)) return;
      toast.error(
        isHttpError(error, 422)
          ? 'No se pudo guardar el orden. La lista cambió: se volvió a cargar.'
          : 'No se pudo guardar el orden',
      );
    },
    onSettled: () => invalidate(client, queryKey),
  });
}

/** Convierte la respuesta de un `PUT …/order` (204 sin cuerpo) en un éxito o un `HttpError`. */
export function expectNoContent(result: { error?: unknown; response: Response }): void {
  if (result.error !== undefined || !result.response.ok) {
    throw new HttpError(
      result.response.status,
      apiErrorMessage(result.error) ?? 'No se pudo guardar el orden',
    );
  }
}
