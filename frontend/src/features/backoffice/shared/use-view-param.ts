import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Estado de vista en la URL (`?tab=`, `?dias=`): lee un parámetro contra una lista blanca y
 * devuelve `fallback` si falta o no es válido, sin reescribir la URL. Escribe con la forma
 * funcional y `replace`, conservando los demás parámetros (`?editar=`) y sin sumar entradas
 * al historial.
 */
export function useViewParam<T extends string | number>(
  name: string,
  allowed: readonly T[],
  fallback: T,
): [T, (value: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(name);
  const value = allowed.find((candidate) => String(candidate) === raw) ?? fallback;

  const setValue = useCallback(
    (next: T) => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          updated.set(name, String(next));
          return updated;
        },
        { replace: true },
      );
    },
    [name, setParams],
  );

  return [value, setValue];
}
