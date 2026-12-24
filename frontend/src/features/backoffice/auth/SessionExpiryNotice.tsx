import { Clock } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { incompleteActionsMessage, useReauthStore } from './reauth-store';
import { useSessionExpiry } from './use-session-expiry';

const HOUR_FORMAT = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * Franjas de sesión del panel (D9 y D6): «Tu sesión vence a las HH:MM» cinco minutos antes, sin
 * cuenta regresiva (el lector de pantalla no la anunciaría cada segundo), y el aviso de cuántas
 * acciones no se completaron mientras la sesión estaba vencida. Los contenedores `role="status"`
 * están siempre en el DOM para que el cambio de contenido se anuncie.
 */
export function SessionExpiryNotice() {
  const { warn, expiresAt } = useSessionExpiry();
  const openRenew = useReauthStore((state) => state.openRenew);
  const status = useReauthStore((state) => state.status);
  const incomplete = useReauthStore((state) => state.incomplete);
  const dismissIncomplete = useReauthStore((state) => state.dismissIncomplete);

  const showWarning = warn && expiresAt !== null && status === 'active';

  return (
    <div className="mx-auto w-full max-w-6xl px-4 empty:hidden">
      <div role="status" data-testid="session-expiry-status">
        {showWarning && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-theme-sm border border-border bg-bg-soft px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <Clock className="size-4 shrink-0" aria-hidden />
              Tu sesión vence a las {HOUR_FORMAT.format(new Date(expiresAt))}. Guardá tus cambios o
              renovala.
            </span>
            <Button type="button" size="sm" variant="outline" onClick={openRenew}>
              Renovar sesión
            </Button>
          </div>
        )}
      </div>
      <div role="status" data-testid="incomplete-actions-status">
        {incomplete > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-theme-sm border border-border bg-bg-soft px-4 py-3 text-sm">
            <span>{incompleteActionsMessage(incomplete)}</span>
            <Button type="button" size="sm" variant="outline" onClick={dismissIncomplete}>
              Entendido
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
