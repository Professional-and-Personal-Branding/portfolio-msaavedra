import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { isHttpError } from '@/shared/lib/api-client';
import { ReauthDialog } from './ReauthDialog';
import { useReauthStore } from './reauth-store';
import { useSession } from './use-session';

/**
 * Puerta de las rutas `/admin/*`: mientras se comprueba la sesión muestra un esqueleto; sin sesión
 * redirige al login recordando el destino. Si la pestaña ya tenía una sesión comprobada, un 401
 * posterior no redirige ni desmonta la pantalla: abre la reautenticación en el lugar
 * (specs `admin-backoffice-shell` y `add-admin-session-reauth`).
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { data, error, isPending } = useSession();
  const location = useLocation();
  const hadSession = useReauthStore((state) => state.hadSession);
  const status = useReauthStore((state) => state.status);
  const markSession = useReauthStore((state) => state.markSession);
  const expire = useReauthStore((state) => state.expire);

  // Un 200 de `/me` deja establecida la sesión de la pestaña (y quién es).
  useEffect(() => {
    if (data) markSession({ id: data.id, email: data.email });
  }, [data, markSession]);

  // Al salir del panel la pestaña deja de tener sesión: al volver, un 401 redirige al login.
  useEffect(() => () => useReauthStore.getState().reset(), []);

  const expired = !data && !isPending && hadSession && isHttpError(error, 401);
  useEffect(() => {
    if (expired) expire();
  }, [expired, expire]);

  if (isPending) {
    return (
      <div role="status" aria-label="Comprobando sesión" className="space-y-4 p-8">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!data && !expired) {
    const to = `${location.pathname}${location.search}`;
    return <Navigate to="/admin/login" state={{ from: to }} replace />;
  }

  // Los hijos van siempre en la misma posición: ni el vencimiento ni la reautenticación los remontan.
  return (
    <>
      {children}
      {(expired || status !== 'active') && <ReauthDialog />}
    </>
  );
}
