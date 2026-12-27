import { useMemo } from 'react';
import {
  computeDeleteImpact,
  describeDeleteImpact,
  type DeleteImpact,
  type DeleteImpactKind,
} from './delete-impact';
import { useCuratedProfilesAdmin } from './use-admin-api';

export type DeleteImpactState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; impact: DeleteImpact; lines: string[] };

interface Options {
  /** Ids que se van a borrar: uno, o la categoría con todas sus skills. */
  ids: readonly string[];
  kind: DeleteImpactKind;
  /** Verdadero solo con el diálogo abierto: cerrarlo no deja consultas montadas. */
  enabled: boolean;
}

/**
 * Impacto del borrado en los perfiles curados (D2 de `add-safe-delete-with-impact`). Con el
 * diálogo abierto vuelve a pedir `GET /api/admin/curated-profiles` aunque la caché sea reciente
 * (`staleTime: 0`): con caché muestra el impacto al instante y lo recalcula al llegar la respuesta;
 * sin caché espera; si falla y no hay nada que mostrar, ofrece reintentar.
 */
export function useDeleteImpact({ ids, kind, enabled }: Options): DeleteImpactState {
  const profiles = useCuratedProfilesAdmin({ enabled, staleTime: 0 });
  const data = profiles.data;
  const idsKey = ids.join('|');
  const ready = useMemo(() => {
    if (!data) return undefined;
    const impact = computeDeleteImpact(idsKey === '' ? [] : idsKey.split('|'), data);
    return { impact, lines: describeDeleteImpact(impact, kind) };
  }, [data, idsKey, kind]);

  if (ready) return { status: 'ready', ...ready };
  if (profiles.isError) return { status: 'error', retry: () => void profiles.refetch() };
  return { status: 'loading' };
}
