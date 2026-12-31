import { useEffect, useState } from 'react';
import { useLocale } from '@/shared/i18n/use-locale';
import { usePendingProfileStore } from './pending-profile-store';

/** Espera antes de mostrar el indicador: una respuesta rápida no lo hace parpadear (D2). */
export const PROFILE_LOADING_DELAY_MS = 150;

/**
 * Barra fina indeterminada en el borde inferior de la barra superior mientras el cambio de perfil
 * espera la respuesta (D2 de `polish-motion-range-and-nav-pending`). En escritorio el menú se cierra
 * al elegir y el enlace en espera se desmonta; esto es lo único que queda a la vista. Todo el aspecto
 * sale de `.t-progress` en `theme.css` (la CSP no admite `style`).
 */
export function ProfileLoadingBar() {
  const { t } = useLocale();
  const pending = usePendingProfileStore((state) => state.pendingSlug !== null);
  const attempt = usePendingProfileStore((state) => state.attempt);
  // Intento cuyo retardo ya venció; así no hace falta limpiar un estado dentro del efecto.
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => setShown(attempt), PROFILE_LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pending, attempt]);

  if (!pending || shown !== attempt) return null;
  return <div role="progressbar" aria-label={t('nav.loadingProfile')} className="t-progress" />;
}
