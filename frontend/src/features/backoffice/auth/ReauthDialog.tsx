import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog';
import { SESSION_QUERY_KEY } from '@/app/query-client';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { api, isHttpError } from '@/shared/lib/api-client';
import { useDraftRecoveryStore } from '../curated-profiles/draft-recovery-store';
import { requestDraftSnapshot, useReauthStore } from './reauth-store';
import { useLogin } from './use-session';

/**
 * Reautenticación en el lugar (D4 de `add-admin-session-reauth`): un `alertdialog` sobre la
 * pantalla, que no se desmonta. Usa `POST /api/auth/login` con el email de la sesión (mismo límite
 * de intentos y mismos mensajes que `LoginPage`). Escape no lo cierra cuando la sesión venció,
 * porque cerrarlo sin elegir dejaría el panel sin sesión y con escrituras retenidas; en modo
 * `renew` (desde la franja) la sesión todavía vale y **Cancelar** lo cierra. La contraseña vive
 * solo en el estado del formulario y se vacía al cerrar.
 */
export function ReauthDialog() {
  const reason = useReauthStore((state) => state.reason);
  const email = useReauthStore((state) => state.email) ?? '';
  const renew = reason === 'renew';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const [password, setPassword] = useState('');
  const passwordRef = useRef<HTMLInputElement>(null);

  /** El mismo administrador volvió a entrar: libera las escrituras y vuelve a pedir lo que había. */
  const succeed = () => {
    setPassword('');
    useReauthStore.getState().resolveReauth();
    void queryClient.invalidateQueries();
  };

  /** Otro administrador: no se reintenta nada ni se conserva lo del anterior. */
  const switchedAdmin = () => {
    setPassword('');
    const store = useReauthStore.getState();
    store.cancelReauth();
    store.reset();
    useDraftRecoveryStore.getState().clear();
    void queryClient.resetQueries();
    void navigate('/admin', { replace: true });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate(
      { email, password },
      {
        onSuccess: (data) => {
          const { adminId } = useReauthStore.getState();
          if (adminId !== null && data.user.id !== adminId) switchedAdmin();
          else succeed();
        },
      },
    );
  };

  const goToLogin = () => {
    // Antes de cancelar: las fichas con cambios dejan su copia (D8).
    requestDraftSnapshot();
    const from = `${location.pathname}${location.search}`;
    const store = useReauthStore.getState();
    store.cancelReauth();
    store.reset();
    void navigate('/admin/login', { state: { from }, replace: true });
    // El `/me` en caché sigue marcando una sesión que ya no vale: sin esto, el login volvería a la pantalla.
    void queryClient.resetQueries({ queryKey: SESSION_QUERY_KEY });
  };

  // Otra pestaña pudo renovar la sesión (la cookie es la misma): al volver, se pregunta a `/me` y,
  // si responde 200 con el mismo administrador, se cierra sin enviar ningún login. Solo con la
  // sesión vencida: en `renew` `/me` ya responde 200 y cerraría el diálogo sin entrar.
  useEffect(() => {
    if (renew) return undefined;
    let active = true;
    const check = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const result = await api.GET('/api/auth/me');
        if (!active || !result.data) return;
        const { adminId } = useReauthStore.getState();
        if (adminId !== null && result.data.id !== adminId) switchedAdmin();
        else succeed();
      } catch {
        // Sin red: el diálogo sigue abierto.
      }
    };
    const onVisible = () => void check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
    // `succeed` y `switchedAdmin` solo leen el store y el cliente: no cambian la suscripción.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renew]);

  const message = login.isError
    ? isHttpError(login.error, 401)
      ? 'Email o contraseña incorrectos'
      : isHttpError(login.error, 429)
        ? login.error.message
        : 'No pudimos contactar al servidor. Intentá de nuevo.'
    : null;

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && renew) useReauthStore.getState().closeRenew();
      }}
    >
      <AlertDialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          passwordRef.current?.focus();
        }}
        onEscapeKeyDown={(event) => {
          if (!renew) event.preventDefault();
        }}
      >
        <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
          <AlertDialogHeader>
            <AlertDialogTitle>{renew ? 'Renovar la sesión' : 'Tu sesión venció'}</AlertDialogTitle>
            <AlertDialogDescription>
              {renew
                ? 'Escribí tu contraseña para empezar una sesión nueva. No perdés nada de lo que estás editando.'
                : 'Volvé a entrar con tu contraseña para seguir donde estabas. Los cambios que estabas guardando se aplican al entrar.'}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reauth-email">Email</Label>
            <Input id="reauth-email" type="email" autoComplete="username" readOnly value={email} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reauth-password">Contraseña</Label>
            <Input
              id="reauth-password"
              ref={passwordRef}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {message && (
            <p role="alert" className="text-sm text-danger-ink">
              {message}
            </p>
          )}

          <AlertDialogFooter>
            {renew && (
              <Button
                type="button"
                variant="outline"
                onClick={() => useReauthStore.getState().closeRenew()}
              >
                Cancelar
              </Button>
            )}
            <Button type="button" variant="outline" onClick={goToLogin}>
              Ir al login
            </Button>
            <Button type="submit" disabled={login.isPending}>
              {login.isPending ? 'Entrando…' : 'Volver a entrar'}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
