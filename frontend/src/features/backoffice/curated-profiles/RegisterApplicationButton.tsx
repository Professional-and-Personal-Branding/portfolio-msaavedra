import { ClipboardList } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/shared/components/ui/button';
import { registerFromProfileUrl } from '../job-postings/intake-defaults';
import type { SavedProfileRef } from './share-link-url';

export const REGISTER_APPLICATION_DISABLED =
  'Guardá el perfil primero para registrar una postulación.';

/**
 * «Registrar postulación» en Publicación (D9 de `add-application-from-job-posting`): navega a
 * Postulaciones con el perfil precargado. Es un enlace, no una escritura: si hay cambios sin
 * guardar, el aviso de salida del constructor interviene como en cualquier otra navegación. Si el
 * perfil se creó desde una vacante, la URL suma `vacante` (D11 de `add-intake-smart-defaults`).
 */
export function RegisterApplicationButton({
  profile,
  sourceJobPostingId = null,
}: {
  profile: SavedProfileRef | undefined;
  sourceJobPostingId?: string | null;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {profile ? (
          <Button asChild variant="outline" size="sm">
            <Link to={registerFromProfileUrl(profile.id, sourceJobPostingId)}>
              <ClipboardList aria-hidden />
              Registrar postulación
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled
            aria-describedby="register-application-reason"
          >
            <ClipboardList aria-hidden />
            Registrar postulación
          </Button>
        )}
      </div>
      {!profile && (
        <p id="register-application-reason" className="text-xs text-text-dim">
          {REGISTER_APPLICATION_DISABLED}
        </p>
      )}
    </div>
  );
}
