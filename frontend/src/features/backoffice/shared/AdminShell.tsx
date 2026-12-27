import { ExternalLink, LogOut, Menu, UserCog } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
import { cn } from '@/shared/lib/utils';
import { translate } from '@/shared/i18n/messages';
import { applyDocumentMeta, restoreDocumentMeta } from '@/shared/lib/document-meta';
import { ThemeProvider } from '@/themes/theme-provider';
import { SessionExpiryNotice } from '../auth/SessionExpiryNotice';
import { useLogout, useSession } from '../auth/use-session';
import { ActionBarInsetProvider } from './action-bar-inset';
import { useActionBarInset } from './use-action-bar-inset';
import { SaveShortcutProvider } from './save-shortcut';
import { IconButton } from './IconButton';
import { reviewBadge } from './review-badge';
import { useAdminTheme, type AdminThemePreference } from './admin-theme';
import { useAdminNavCollapsed } from './admin-nav-state';
import { AdminNavTree, CollapseNavButton } from './AdminNav';
import { useReviewBadge } from './use-admin-api';

/** Texto de las acciones del header: visible desde `sm`; con la barra lateral ya no hace falta ocultarlo. */
const ACTION_LABEL = 'hidden sm:inline';

/**
 * Marco del backoffice. Usa su propio tema (`admin-light` o `admin-dark`, D1 y D2 de
 * `restyle-admin-shell-and-components`): sigue a `prefers-color-scheme` o a la cookie
 * `admin_theme`, y es independiente de los presets públicos y del tema que se esté editando en el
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

  const theme = useAdminTheme();

  return (
    <ThemeProvider documentColorScheme tokens={theme.tokens} name={theme.name}>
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

/** Etiquetas del conmutador «Tema del panel» (D2). */
const THEME_OPTIONS: ReadonlyArray<{ value: AdminThemePreference; label: string }> = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

function isThemePreference(value: string): value is AdminThemePreference {
  return THEME_OPTIONS.some((option) => option.value === value);
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const { data: admin } = useSession();
  const { logout, isPending } = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useAdminNavCollapsed();
  const theme = useAdminTheme();
  const location = useLocation();
  // Errores más avisos del reporte de Revisión; si la consulta falla no hay contador ni aviso.
  const review = useReviewBadge().data;
  const badge = review ? reviewBadge(review.summary) : null;

  return (
    <>
      <SkipLink label={translate('es', 'a11y.skipToContent')} />
      <div className="flex min-h-screen flex-1">
        {/* Barra lateral desde `lg` (D3); por debajo, el mismo árbol en el menú lateral. */}
        <aside
          className={cn(
            'sticky top-0 hidden h-screen shrink-0 flex-col gap-4 overflow-y-auto border-r border-border bg-bg-soft py-4 lg:flex',
            collapsed ? 'w-16 items-center px-2' : 'w-60 px-3',
          )}
        >
          <div
            className={cn(
              'flex items-center',
              collapsed ? 'flex-col gap-2' : 'justify-between pl-3',
            )}
          >
            <Link
              to="/admin"
              className={cn(
                'font-heading text-sm font-bold tracking-tight',
                collapsed && 'sr-only',
              )}
            >
              Backoffice
            </Link>
            <CollapseNavButton collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
          </div>
          <nav aria-label="Secciones" id="admin-sidebar-nav" className="w-full">
            <AdminNavTree badge={badge} compact={collapsed} />
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 border-b border-border glass">
            <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <IconButton
                    variant="outline"
                    size="icon-sm"
                    className="lg:hidden"
                    label="Abrir menú"
                  >
                    <Menu aria-hidden />
                  </IconButton>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Backoffice</SheetTitle>
                    <SheetDescription>Administración del portafolio</SheetDescription>
                  </SheetHeader>
                  <nav aria-label="Secciones" className="px-4 pb-6">
                    <AdminNavTree badge={badge} onNavigate={() => setMenuOpen(false)} />
                  </nav>
                </SheetContent>
              </Sheet>

              <Link to="/admin" className="font-heading text-sm font-bold tracking-tight lg:hidden">
                Backoffice
              </Link>

              <div className="ml-auto flex shrink-0 items-center gap-2">
                <Button asChild variant="outline" size="sm" className="min-w-(--t-control-h-sm)">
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
                {/* Menú Cuenta (D9): quién está conectado, el tema del panel, la pantalla de la cuenta y Cerrar sesión. */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-w-(--t-control-h-sm)"
                      aria-label="Cuenta"
                      title="Cuenta"
                    >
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
                    <DropdownMenuLabel className="text-xs font-semibold text-text-dim">
                      Tema del panel
                    </DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={theme.preference}
                      onValueChange={(value) => {
                        if (isThemePreference(value)) theme.setPreference(value);
                      }}
                    >
                      {THEME_OPTIONS.map((option) => (
                        <DropdownMenuRadioItem key={option.value} value={option.value}>
                          {option.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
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
        </div>
      </div>
    </>
  );
}
