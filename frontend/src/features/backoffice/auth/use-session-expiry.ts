import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { SESSION_QUERY_KEY } from '@/app/query-client';
import { useSession } from './use-session';

/** Cuánto antes del vencimiento aparece la franja (P2 = B: 5 minutos fijos). */
export const WARN_BEFORE_MS = 5 * 60 * 1000;
/** `setTimeout` guarda la demora en 32 bits con signo: más que esto se dispararía de inmediato. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/** `expiresAt` de `/me` en milisegundos, o `null` si falta o no es una fecha (API vieja). */
export function parseExpiresAt(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/** `setTimeout` que trocea las demoras largas; devuelve la función que lo cancela. */
function setLongTimeout(callback: () => void, delay: number): () => void {
  let handle: ReturnType<typeof setTimeout>;
  const arm = (remaining: number) => {
    if (remaining > MAX_TIMEOUT_MS) {
      handle = setTimeout(() => arm(remaining - MAX_TIMEOUT_MS), MAX_TIMEOUT_MS);
    } else {
      handle = setTimeout(callback, remaining);
    }
  };
  arm(Math.max(0, delay));
  return () => clearTimeout(handle);
}

export interface SessionExpiry {
  /** Hay que mostrar la franja: faltan 5 minutos o menos y la sesión todavía no venció. */
  warn: boolean;
  /** Vencimiento en ms desde la época, o `null` sin dato. */
  expiresAt: number | null;
}

/**
 * Aviso de sesión por vencer (D9): dos temporizadores, uno a `expiresAt - 5 min` y otro a
 * `expiresAt`, sin cuenta regresiva ni consultas periódicas. Al llegar el vencimiento, o al volver
 * a la pestaña después, vuelve a pedir `/me` (los navegadores frenan los temporizadores de una
 * pestaña oculta). Se reprograma cada vez que cambia `expiresAt`. El 401 es la fuente de verdad: el
 * reloj del cliente puede diferir del servidor.
 */
export function useSessionExpiry(): SessionExpiry {
  const { data } = useSession();
  const queryClient = useQueryClient();
  const expiresAt = parseExpiresAt(data?.expiresAt);
  const [warn, setWarn] = useState(false);
  // Un `/me` con el mismo `expiresAt` después de vencer indica un reloj adelantado: no se hace un bucle.
  const askedFor = useRef<number | null>(null);

  useEffect(() => {
    // Sin vencimiento no hay nada que programar; `warn` se ignora más abajo y se recalcula al volver uno.
    if (expiresAt === null) return undefined;
    let cancel: () => void = () => undefined;

    const schedule = () => {
      cancel();
      const now = Date.now();
      if (now >= expiresAt) {
        setWarn(false);
        if (askedFor.current !== expiresAt) {
          askedFor.current = expiresAt;
          void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
        }
        return;
      }
      const warnAt = expiresAt - WARN_BEFORE_MS;
      if (now >= warnAt) {
        setWarn(true);
        cancel = setLongTimeout(schedule, expiresAt - now);
      } else {
        setWarn(false);
        cancel = setLongTimeout(schedule, warnAt - now);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') schedule();
    };

    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancel();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [expiresAt, queryClient]);

  return { warn: warn && expiresAt !== null, expiresAt };
}
