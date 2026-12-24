import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Estado de vista en la URL (`?tab=`, `?dias=`): lee un parámetro contra una lista blanca y
 * devuelve `fallback` si falta o no es válido, sin reescribir la URL. Escribe con la forma
 * funcional y `replace`, conservando los demás parámetros (`?editar=`) y sin sumar entradas
 * al historial.
 *
 * Con `omitFallback`, elegir el valor por defecto **borra** el parámetro en lugar de escribirlo,
 * así la URL sin parámetros es el estado por defecto y no hay dos URLs para lo mismo (D2 de
 * `add-admin-list-toolbar`).
 */
export function useViewParam<T extends string | number>(
  name: string,
  allowed: readonly T[],
  fallback: T,
  options?: { omitFallback?: boolean },
): [T, (value: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(name);
  const value = allowed.find((candidate) => String(candidate) === raw) ?? fallback;

  const omitFallback = options?.omitFallback === true;

  const setValue = useCallback(
    (next: T) => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          if (omitFallback && next === fallback) updated.delete(name);
          else updated.set(name, String(next));
          return updated;
        },
        { replace: true },
      );
    },
    [name, setParams, omitFallback, fallback],
  );

  return [value, setValue];
}
