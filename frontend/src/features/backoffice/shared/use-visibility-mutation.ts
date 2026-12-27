import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { toast } from '@/shared/components/ui/toast';
import { apiErrorMessage, HttpError, isHttpError } from '@/shared/lib/api-client';
import { invalidate } from './invalidate';

interface VisibilityInput {
  id: string;
  visible: boolean;
  /** Nombre del ítem para el aviso de error. */
  name: string;
}

interface VisibilityOptions {
  queryKey: readonly unknown[];
  /** El `PATCH` con solo `{ visible }`; lanza `HttpError` si no es 2xx. */
  request: (id: string, visible: boolean) => Promise<void>;
}

/**
 * Visibilidad desde la fila (D4 de `add-inline-visibility-and-reorder`): optimista, con copia y
 * vuelta atrás. `pendingIds` deja el Switch de cada ítem deshabilitado mientras su petición está
 * en vuelo, para no encadenar dos `PATCH` del mismo ítem.
 */
export function useVisibilityMutation<T extends { id: string; visible: boolean }>({
  queryKey,
  request,
}: VisibilityOptions) {
  const client = useQueryClient();
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const track = useCallback((id: string, pending: boolean) => {
    setPendingIds((current) => {
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const mutation = useMutation({
    mutationKey: ['admin', 'visibility'],
    mutationFn: ({ id, visible }: VisibilityInput) => request(id, visible),
    onMutate: async ({ id, visible }) => {
      track(id, true);
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<T[]>(queryKey);
      if (previous) {
        client.setQueryData<T[]>(
          queryKey,
          previous.map((item) => (item.id === id ? { ...item, visible } : item)),
        );
      }
      return { previous };
    },
    onError: (error, { name }, context) => {
      if (context?.previous) client.setQueryData(queryKey, context.previous);
      if (isHttpError(error, 401)) return;
      toast.error(`No se pudo cambiar la visibilidad de ${name}`, {
        description: isHttpError(error, 400)
          ? 'Abrí el formulario para revisar sus datos.'
          : undefined,
      });
    },
    onSettled: (_data, _error, { id }) => {
      track(id, false);
      invalidate(client, queryKey);
    },
  });

  return {
    /** `onSuccess` corre solo si el `PATCH` se confirma (el aviso de «quedó oculto» no se adelanta). */
    setVisible: (input: VisibilityInput, onSuccess?: () => void) =>
      mutation.mutate(input, { onSuccess }),
    isPending: (id: string) => pendingIds.has(id),
  };
}

/** Convierte la respuesta de un `PATCH` en un éxito o un `HttpError`. */
export function expectOk(result: { error?: unknown; response: Response }): void {
  if (result.error !== undefined || !result.response.ok) {
    throw new HttpError(
      result.response.status,
      apiErrorMessage(result.error) ?? 'No se pudo cambiar la visibilidad',
    );
  }
}
