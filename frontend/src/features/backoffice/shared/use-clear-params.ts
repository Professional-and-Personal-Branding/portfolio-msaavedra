import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/**
 * «Limpiar filtros» (D8 de `add-admin-list-toolbar`): borra los parámetros dados en **una sola**
 * escritura funcional con `replace` y conserva el resto (`?agrupar=`, `?editar=`). Dos escrituras
 * seguidas en el mismo evento podrían leer la ubicación anterior y deshacerse entre sí.
 */
export function useClearParams(names: readonly string[]): () => void {
  const [, setParams] = useSearchParams();
  const key = names.join('|');
  return useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        for (const name of key.split('|')) updated.delete(name);
        return updated;
      },
      { replace: true },
    );
  }, [key, setParams]);
}
