import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Texto libre de un listado en la URL (`?q=`, D2 de `add-admin-list-toolbar`). El campo se controla
 * con una **copia local**: así cada tecla se pinta en el mismo render aunque el router actualice la
 * ubicación en una transición, sin saltos de cursor ni teclas perdidas.
 *
 * `setValue` actualiza la copia y escribe la URL en cada cambio con la forma funcional y `replace`
 * (sin entradas nuevas en el historial), conservando los demás parámetros; la cadena vacía borra el
 * parámetro. El valor se guarda tal cual, sin recortar: el espacio entre dos palabras es parte de lo
 * escrito. Si la URL cambia por fuera (Atrás, un enlace, «Limpiar filtros»), la copia se sincroniza.
 */
export function useSearchParamText(name: string): [string, (next: string) => void] {
  const [params, setParams] = useSearchParams();
  const urlValue = params.get(name) ?? '';
  const [value, setLocal] = useState(urlValue);

  // Valores que escribió este hook y que la URL todavía no reflejó: distinguen una escritura propia
  // que llega con retraso (no debe pisar lo que ya se escribió después) de un cambio externo.
  const pending = useRef<string[]>([]);
  const previousUrl = useRef(urlValue);
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
    if (urlValue !== previousUrl.current) {
      previousUrl.current = urlValue;
      const own = pending.current.indexOf(urlValue);
      if (own >= 0) {
        pending.current.splice(0, own + 1);
      } else {
        pending.current = [];
        setLocal(urlValue);
      }
    }
    // La URL ya alcanzó lo escrito: no queda nada en vuelo.
    if (urlValue === latest.current) pending.current = [];
  }, [value, urlValue]);

  const setValue = useCallback(
    (next: string) => {
      setLocal(next);
      pending.current.push(next);
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          if (next === '') updated.delete(name);
          else updated.set(name, next);
          return updated;
        },
        { replace: true },
      );
    },
    [name, setParams],
  );

  return [value, setValue];
}
