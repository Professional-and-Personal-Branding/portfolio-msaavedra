import { Link } from 'react-router';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { profilePath } from '@/shared/lib/profile-link';
import type { AdminCuratedProfile } from '../shared/admin-types';

/** Valor del selector para «sin filtro»: no es un id de perfil. */
export const ALL_PROFILES = 'todos';

interface ProfileSelectProps {
  profiles: readonly AdminCuratedProfile[];
  /** Id elegido o `ALL_PROFILES`. */
  value: string;
  onChange: (value: string) => void;
  /** La lista de perfiles falló o todavía no llegó: el selector no ofrece nada más. */
  disabled?: boolean;
}

/**
 * Selector **Perfil** del Dashboard (D6 de `add-dashboard-profile-filter`): «Todos los perfiles»,
 * los perfiles activos por slug y, al final, los archivados marcados.
 */
export function ProfileSelect({ profiles, value, onChange, disabled }: ProfileSelectProps) {
  const bySlug = (a: AdminCuratedProfile, b: AdminCuratedProfile) => a.slug.localeCompare(b.slug);
  const active = profiles.filter((profile) => profile.archivedAt === null).sort(bySlug);
  const archived = profiles.filter((profile) => profile.archivedAt !== null).sort(bySlug);
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-56" aria-label="Perfil">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_PROFILES}>Todos los perfiles</SelectItem>
        {active.map((profile) => (
          <SelectItem key={profile.id} value={profile.id}>
            {profile.slug}
          </SelectItem>
        ))}
        {archived.map((profile) => (
          <SelectItem key={profile.id} value={profile.id}>
            {profile.slug} (archivado)
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface ProfileStripProps {
  profile: Pick<AdminCuratedProfile, 'id' | 'slug' | 'archivedAt'>;
  onClear: () => void;
}

/** Franja «Mostrando solo <slug>» con los accesos al perfil elegido (D7). */
export function ProfileStrip({ profile, onClear }: ProfileStripProps) {
  const archived = profile.archivedAt !== null;
  return (
    <div
      className="surface mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 p-card"
      role="group"
      aria-label="Perfil elegido"
    >
      <p className="min-w-0 flex-1 text-sm">
        Mostrando solo <strong className="break-all">{profile.slug}</strong>
        {archived && (
          <Badge variant="outline" className="ml-2 text-text-muted">
            archivado
          </Badge>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link to={`/admin/perfiles/${profile.id}`} className="hover:text-brand-ink hover:underline">
          Editar
        </Link>
        {!archived && (
          <Link
            to={profilePath(profile.slug)}
            target="_blank"
            rel="noreferrer"
            className="hover:text-brand-ink hover:underline"
          >
            Ver
          </Link>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          Quitar filtro
        </Button>
      </div>
    </div>
  );
}
