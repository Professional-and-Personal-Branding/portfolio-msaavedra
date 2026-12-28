import { useQueryClient } from '@tanstack/react-query';
import { type MouseEvent, useCallback, useContext, useRef, useState } from 'react';
import { UNSAFE_DataRouterContext, useLocation, useNavigate } from 'react-router';
import { useLocale } from '@/shared/i18n/use-locale';
import type { ProfileLink } from '@/shared/lib/profile-link';
import { ThemeContext } from '@/themes/theme-context';
import {
  curatedProfileQueryKey,
  fetchCuratedProfile,
} from '../curated-view/hooks/use-curated-profile';

/** Estado de la ubicación que pide mover el foco al título del perfil nuevo (D4). */
export const PROFILE_NAV_STATE = { focusProfileHeading: true } as const;

/** Tope de la espera del perfil antes de navegar sin transición (D1 de `relook-view-transitions`). */
export const PROFILE_FETCH_TIMEOUT_MS = 1000;

const STALE_TIME_MS = 5 * 60 * 1000;

/** Último clic que tomó la navegación; vale para todos los enlaces (gana el último destino). */
let latestAttempt = 0;

export interface ProfileNavigation {
  /**
   * Para el `onClick` de un enlace a un perfil. Devuelve `true` si tomó la navegación (frenó el
   * enlace: pide el perfil y navega después); `false` si el enlace debe navegar como siempre.
   * `onNavigated` corre justo después de navegar (el panel móvil se cierra entonces, y no antes,
   * para que el enlace en espera siga a la vista con su `aria-busy`).
   */
  onProfileLinkClick: (
    event: MouseEvent<HTMLAnchorElement>,
    to: ProfileLink,
    slug: string,
    onNavigated?: () => void,
  ) => boolean;
  /** Perfil por el que se espera la respuesta, o `null`. */
  pendingSlug: string | null;
}

/**
 * Cambio de perfil con view transition: primero los datos, después la navegación (D1), para que la
 * foto nueva sea el perfil y no el esqueleto. Sin soporte, con movimiento reducido o con
 * modificadores no interviene (D2).
 */
export function useProfileNavigation(): ProfileNavigation {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // `useNavigate` bajo un `<Routes>` declarativo (las rutas de la app) navega por el `navigator` del
  // router, que descarta la opción `viewTransition`. Para pedirla hay que llamar al router de datos.
  const dataRouter = useContext(UNSAFE_DataRouterContext)?.router;
  const queryClient = useQueryClient();
  const { locale } = useLocale();
  // Sin `ThemeProvider` (tests de piezas sueltas) no hay animaciones: el enlace navega como siempre.
  const animationsEnabled = useContext(ThemeContext)?.animationsEnabled ?? false;
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // El temporizador no se limpia al desmontar: el menú se cierra al elegir y desmonta el enlace, y
  // la navegación igual tiene que ocurrir al vencer el tope.
  const onProfileLinkClick = useCallback(
    (
      event: MouseEvent<HTMLAnchorElement>,
      to: ProfileLink,
      slug: string,
      onNavigated?: () => void,
    ): boolean => {
      const plainClick =
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !event.altKey;
      if (
        !plainClick ||
        !animationsEnabled ||
        typeof document.startViewTransition !== 'function' ||
        to.pathname === pathname
      ) {
        return false;
      }

      event.preventDefault();
      const current = ++latestAttempt;
      setPendingSlug(slug);
      if (timer.current) clearTimeout(timer.current);

      const arrived = queryClient
        .fetchQuery({
          queryKey: curatedProfileQueryKey(slug, { locale, token: null }),
          queryFn: () => fetchCuratedProfile(slug, locale, null),
          staleTime: STALE_TIME_MS,
        })
        .then(
          () => true,
          () => false,
        );
      const expired = new Promise<boolean>((resolve) => {
        timer.current = setTimeout(() => resolve(false), PROFILE_FETCH_TIMEOUT_MS);
      });

      void Promise.race([arrived, expired]).then((ok) => {
        if (timer.current) clearTimeout(timer.current);
        // Un clic posterior ya tomó la navegación: gana el último destino.
        setPendingSlug(null);
        if (latestAttempt !== current) return;
        if (ok && dataRouter) {
          void dataRouter.navigate(to, { viewTransition: true, state: PROFILE_NAV_STATE });
        } else {
          void navigate(to, { state: PROFILE_NAV_STATE });
        }
        onNavigated?.();
      });
      return true;
    },
    [animationsEnabled, dataRouter, locale, navigate, pathname, queryClient],
  );

  return { onProfileLinkClick, pendingSlug };
}
