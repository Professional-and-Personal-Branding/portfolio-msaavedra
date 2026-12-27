import {
  Briefcase,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Palette,
  Sparkles,
  UserCog,
  Wrench,
} from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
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
import { MAIN_CONTENT_ID, SkipLink } from '@/shared/components/skip-link';
import { Toaster } from '@/shared/components/ui/sonner';
import { translate } from '@/shared/i18n/messages';
import { applyDocumentMeta, restoreDocumentMeta } from '@/shared/lib/document-meta';
import { cn } from '@/shared/lib/utils';
import { ThemeProvider } from '@/themes/theme-provider';
import { SessionExpiryNotice } from '../auth/SessionExpiryNotice';
import { useLogout, useSession } from '../auth/use-session';
import { ActionBarInsetProvider } from './action-bar-inset';
import { useActionBarInset } from './use-action-bar-inset';
import { SaveShortcutProvider } from './save-shortcut';
import { IconButton } from './IconButton';
import { reviewBadge, type ReviewBadge } from './review-badge';
import { useReviewBadge } from './use-admin-api';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/portada', label: 'Portada', icon: IdCard, end: false },
  { to: '/admin/experiencias', label: 'Experiencias', icon: Wrench, end: false },
  { to: '/admin/skills', label: 'Skills', icon: Sparkles, end: false },
  { to: '/admin/formacion', label: 'Formación', icon: GraduationCap, end: false },
  { to: '/admin/proyectos', label: 'Proyectos', icon: FolderGit2, end: false },
  { to: '/admin/perfiles', label: 'Perfiles curados', icon: Palette, end: false },
  { to: '/admin/postulaciones', label: 'Postulaciones', icon: Briefcase, end: false },
  { to: '/admin/revision', label: 'Revisión', icon: ListChecks, end: false },
] as const;

/** Texto de las acciones del header: visible desde `sm` y oculto desde `lg` (solo ícono: la barra necesita el ancho). */
const ACTION_LABEL = 'hidden sm:inline lg:hidden';

/**
 * Marco del backoffice. Fija el preset `modern-dark` para que el panel tenga
 * una apariencia estable, independiente del tema que se esté editando en el
 * customizador (decisión D4).
 */
export function AdminShell({ children }: { children: ReactNode }) {
  // El backoffice nunca se indexa (spec `public-seo`).
  useEffect(() => {
    applyDocumentMeta({
      title: 'Backoffice · Portafolio',
      description: 'Panel de administración del portafolio.',
      canonical: `${globalThis.location?.origin ?? ''}/admin`,
      locale: 'es',
      noindex: true,
    });
    return () => restoreDocumentMeta();
  }, []);

  return (
    <ThemeProvider documentColorScheme presetSlug="modern-dark">
      {/* `--admin-action-bar-h` (4 rem) es el alto de `StickyActionBar`: una constante de diseño del panel, no un token del tema. */}
      <div className="contents" style={{ '--admin-action-bar-h': '4rem' } as CSSProperties}>
        <ActionBarInsetProvider>
          <SaveShortcutProvider>
            <div className="flex min-h-screen flex-col">{children}</div>
          </SaveShortcutProvider>
          <ShellToaster />
        </ActionBarInsetProvider>
      </div>
    </ThemeProvider>
  );
}

/** Los avisos suben por encima de la barra fija mientras haya una montada (D6 de `add-admin-ui-kit`). */
function ShellToaster() {
  const withBar = useActionBarInset();
  return (
    <Toaster
      position="bottom-right"
      richColors
      closeButton
      offset={withBar ? { bottom: 'calc(var(--admin-action-bar-h) + 24px)' } : undefined}
      mobileOffset={withBar ? { bottom: 'calc(var(--admin-action-bar-h) + 16px)' } : undefined}
    />
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const { data: admin } = useSession();
  const { logout, isPending } = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  // Errores más avisos del reporte de Revisión; si la consulta falla no hay contador ni aviso.
  const review = useReviewBadge().data;
  const badge = review ? reviewBadge(review.summary) : null;

  return (
    <>
      <SkipLink label={translate('es', 'a11y.skipToContent')} />
      <header className="sticky top-0 z-40 border-b border-border glass">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 py-3">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <IconButton variant="outline" size="icon-sm" className="xl:hidden" label="Abrir menú">
                <Menu aria-hidden />
              </IconButton>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>Backoffice</SheetTitle>
                <SheetDescription>Administración del portafolio</SheetDescription>
              </SheetHeader>
              <nav aria-label="Secciones" className="flex flex-col gap-1 px-4 pb-6">
                <NavLinks badge={badge} onNavigate={() => setMenuOpen(false)} />
              </nav>
            </SheetContent>
          </Sheet>

          <Link to="/admin" className="font-heading text-sm font-bold tracking-tight">
            Backoffice
          </Link>

          {/* La barra completa solo cabe desde `xl`; por debajo, el menú lateral. */}
          <nav
            aria-label="Secciones"
            className="ml-4 hidden min-w-0 items-center gap-0.5 overflow-x-auto xl:flex"
          >
            <NavLinks badge={badge} />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {/* Desde `lg` la navegación ocupa el ancho: las acciones van solo con ícono (con `title`). */}
            <Button asChild variant="outline" size="sm">
              <Link
                to="/"
                target="_blank"
                rel="noreferrer"
                aria-label="Ver portafolio"
                title="Ver portafolio"
              >
                <ExternalLink aria-hidden />
                <span className={ACTION_LABEL}>Ver portafolio</span>
              </Link>
            </Button>
            {/* Menú Cuenta (D9): quién está conectado, la pantalla de la cuenta y Cerrar sesión. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Cuenta" title="Cuenta">
                  <UserCog aria-hidden />
                  <span className={ACTION_LABEL}>Cuenta</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                {admin && (
                  <DropdownMenuLabel className="flex flex-col font-normal">
                    <span className="font-semibold text-text">{admin.name}</span>
                    <span className="text-xs text-text-muted">{admin.email}</span>
                  </DropdownMenuLabel>
                )}
                <DropdownMenuItem asChild>
                  <Link to="/admin/cuenta">
                    <UserCog aria-hidden />
                    Cuenta y contraseña
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={isPending} onSelect={() => void logout()}>
                  <LogOut aria-hidden />
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <SessionExpiryNotice />

      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        key={location.pathname}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none"
      >
        {children}
      </main>
    </>
  );
}

/** Tono del contador de Revisión: texto en el color `*-ink` del tema (contraste AA ya validado). */
const BADGE_TONE: Readonly<Record<ReviewBadge['tone'], string>> = {
  danger: 'text-danger-ink',
  'brand-2': 'text-brand-2-ink',
};

/**
 * Contador de pendientes junto a **Revisión**: el número va oculto a los lectores de pantalla y un
 * texto oculto completa el nombre del enlace («Revisión, 2 errores y 3 avisos»).
 */
function ReviewCounter({ badge }: { badge: ReviewBadge }) {
  return (
    <>
      <Badge
        variant="outline"
        aria-hidden="true"
        data-testid="review-badge"
        className={cn('px-1.5 py-0', BADGE_TONE[badge.tone])}
      >
        {badge.count}
      </Badge>
      <span className="sr-only">{badge.description}</span>
    </>
  );
}

function NavLinks({ badge, onNavigate }: { badge: ReviewBadge | null; onNavigate?: () => void }) {
  return (
    <>
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              // En la barra horizontal (`xl`) el padding baja a 6 px para que entren nueve secciones.
              'flex items-center gap-2 rounded-theme-sm px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors xl:px-1.5',
              isActive
                ? 'bg-brand/15 text-brand-ink'
                : 'text-text-muted hover:bg-bg-soft hover:text-text',
            )
          }
        >
          <item.icon className="size-4" aria-hidden />
          {item.label}
          {item.to === '/admin/revision' && badge && <ReviewCounter badge={badge} />}
        </NavLink>
      ))}
    </>
  );
}
