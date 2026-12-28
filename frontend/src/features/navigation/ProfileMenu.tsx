import { Check } from 'lucide-react';
import { type ComponentProps, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/components/ui/sheet';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useLocale } from '@/shared/i18n/use-locale';
import { buildProfileLink } from '@/shared/lib/profile-link';
import { cn } from '@/shared/lib/utils';
import { useUiStore } from '@/shared/stores/ui.store';
import type { CuratedProfileSummary } from '@/shared/types/portfolio';
import { groupProfilesByRoleType } from './group-profiles';
import { useCuratedProfiles } from '../curated-view/hooks/use-curated-profile';
import type { DeferredMenuInitProps } from './DeferredMenu';
import { PROFILE_NAV_STATE, useProfileNavigation } from './profile-navigation';
import { MobileMenuTrigger, ProfilesTrigger } from './menu-triggers';

interface ProfileMenuProps extends DeferredMenuInitProps {
  activeSlug: string;
}

/** Menú de perfiles curados: dropdown en escritorio, panel lateral en móvil. */
export function ProfileMenu({ activeSlug, init }: ProfileMenuProps) {
  const { locale, t } = useLocale();
  const { data, isPending } = useCuratedProfiles(locale);
  const menuOpen = useUiStore((s) => s.menuOpen);
  const setMenuOpen = useUiStore((s) => s.setMenuOpen);
  const profiles = data ?? [];
  const focusTrigger = init?.focus === true && init.open === null;

  // Activado en el disparador provisional de móvil antes de la carga: el panel abre al montarse.
  useEffect(() => {
    if (init?.open === 'mobile') setMenuOpen(true);
  }, [init, setMenuOpen]);

  return (
    <>
      <div className="hidden md:block">
        <DropdownMenu defaultOpen={init?.open === 'desktop'}>
          <DropdownMenuTrigger asChild>
            <ProfilesTrigger autoFocus={focusTrigger} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-[70vh] w-72 overflow-y-auto">
            {isPending ? (
              <MenuSkeleton />
            ) : (
              groupProfilesByRoleType(profiles).map((group, index) => (
                <DropdownMenuGroup key={group.roleType}>
                  {index > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-xs font-bold tracking-[0.08em] text-brand-ink uppercase">
                    {group.roleType || t('nav.home')}
                  </DropdownMenuLabel>
                  {group.profiles.map((profile) => (
                    <DropdownMenuItem key={profile.slug} asChild>
                      <ProfileLink profile={profile} active={profile.slug === activeSlug} />
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="md:hidden">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <MobileMenuTrigger autoFocus={focusTrigger} />
          </SheetTrigger>
          <SheetContent
            side="left"
            closeLabel={t('nav.close')}
            className="w-[85vw] max-w-sm overflow-y-auto"
          >
            <SheetHeader>
              <SheetTitle>{t('nav.profiles')}</SheetTitle>
              <SheetDescription>{t('nav.profilesHint')}</SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-6">
              {isPending ? (
                <MenuSkeleton />
              ) : (
                <ProfileMenuList
                  profiles={profiles}
                  activeSlug={activeSlug}
                  onNavigate={() => setMenuOpen(false)}
                />
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

interface ProfileMenuListProps {
  profiles: readonly CuratedProfileSummary[];
  activeSlug: string;
  onNavigate?: () => void;
}

/** Lista agrupada por `roleType` (pura: recibe los perfiles). */
export function ProfileMenuList({ profiles, activeSlug, onNavigate }: ProfileMenuListProps) {
  const { t } = useLocale();
  return (
    <nav aria-label={t('nav.profiles')} className="flex flex-col gap-5">
      {groupProfilesByRoleType(profiles).map((group) => (
        <section key={group.roleType} aria-label={group.roleType || t('nav.home')}>
          <h3 className="mb-2 pl-1 text-xs font-bold tracking-[0.08em] text-brand-ink uppercase">
            {group.roleType || t('nav.home')}
          </h3>
          <ul className="flex flex-col gap-1.5">
            {group.profiles.map((profile) => (
              <li key={profile.slug}>
                <ProfileLink
                  profile={profile}
                  active={profile.slug === activeSlug}
                  onNavigate={onNavigate}
                  className="w-full"
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

interface ProfileLinkProps extends Omit<ComponentProps<typeof Link>, 'to' | 'children'> {
  profile: CuratedProfileSummary;
  active: boolean;
  /** Avisa que se navegó (el panel móvil se cierra); no es el `onClick` que inyecta Radix. */
  onNavigate?: () => void;
}

/**
 * Reenvía el resto de las props al enlace: `DropdownMenuItem asChild` le pasa `role="menuitem"`, el
 * registro del ítem y los manejadores del teclado, y sin ellos el menú queda sin ítems válidos
 * (axe: `aria-required-children`) y sin navegación con flechas.
 */
function ProfileLink({ profile, active, className, onNavigate, ...rest }: ProfileLinkProps) {
  const [params] = useSearchParams();
  const to = buildProfileLink(profile.slug, params);
  const { onProfileLinkClick, pendingSlug } = useProfileNavigation();
  const busy = pendingSlug === profile.slug;
  return (
    <Link
      {...rest}
      to={to}
      state={PROFILE_NAV_STATE}
      onClick={(event) => {
        rest.onClick?.(event);
        // Si la transición tomó la navegación, el panel móvil sigue abierto con el enlace en
        // espera y se cierra al navegar; si no, se cierra enseguida como siempre.
        if (!onProfileLinkClick(event, to, profile.slug, onNavigate)) onNavigate?.();
      }}
      aria-current={active ? 'page' : undefined}
      aria-busy={busy || undefined}
      className={cn(
        busy && 'cursor-progress',
        'flex min-h-(--t-control-h) items-center gap-2 rounded-theme-sm border border-border bg-card px-3 py-2 text-left leading-tight transition-colors hover:border-brand hover:text-text',
        // El activo se distingue sin depender del color (D1 de `relook-components`): tinte, borde
        // fuerte, ícono y `aria-current`.
        active && 'border-border-strong bg-brand-tint text-text',
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="text-sm font-semibold">{profile.title}</span>
        {profile.techFocus && <span className="text-xs text-text-dim">{profile.techFocus}</span>}
      </span>
      {active && <Check className="size-4 shrink-0 text-brand-ink" aria-hidden />}
    </Link>
  );
}

function MenuSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-2" aria-busy>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
