import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NavLink, useMatch } from 'react-router';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';
import { cn } from '@/shared/lib/utils';
import { ADMIN_NAV, REVIEW_PATH, type AdminNavItem } from './admin-nav';
import { IconButton } from './IconButton';
import type { ReviewBadge } from './review-badge';

/** Tono del contador de Revisión: texto en el color `*-ink` del tema (contraste AA ya validado). */
const BADGE_TONE: Readonly<Record<ReviewBadge['tone'], string>> = {
  danger: 'text-danger-ink',
  'brand-2': 'text-brand-2-ink',
};

/**
 * Contador de pendientes junto a **Revisión**: el número va oculto a los lectores de pantalla y un
 * texto oculto completa el nombre del enlace («Revisión, 2 errores y 3 avisos»).
 */
function ReviewCounter({ badge, compact }: { badge: ReviewBadge; compact: boolean }) {
  return (
    <>
      <Badge
        variant="outline"
        aria-hidden="true"
        data-testid="review-badge"
        className={cn(
          'px-1.5 py-0',
          BADGE_TONE[badge.tone],
          compact && 'absolute top-0.5 right-0.5 bg-bg px-1 text-xs leading-4',
        )}
      >
        {badge.count}
      </Badge>
      <span className="sr-only">{badge.description}</span>
    </>
  );
}

function NavItemLink({
  item,
  badge,
  compact,
  onNavigate,
}: {
  item: AdminNavItem;
  badge: ReviewBadge | null;
  compact: boolean;
  onNavigate?: () => void;
}) {
  // El estado activo se calcula acá y no con la función de `className` de `NavLink`: el `Slot` del
  // Tooltip no sabe combinar una función y la volvería texto.
  const active = useMatch({ path: item.to, end: item.end }) !== null;
  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      data-slot="admin-nav-link"
      className={cn(
        // El activo no depende del color: barra de 3 px a la izquierda (un borde, así sobrevive a
        // `forced-colors`) y peso de texto. El inactivo reserva el mismo borde para no moverse.
        'relative flex min-h-(--t-control-h) items-center gap-2 rounded-theme-sm border-l-[3px] px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none',
        compact && 'justify-center px-0',
        active
          ? 'border-l-brand-ink bg-brand-tint font-semibold text-text'
          : 'border-l-transparent text-text-muted hover:bg-bg-soft hover:text-text',
      )}
    >
      <item.icon className="size-4 shrink-0" aria-hidden />
      <span className={compact ? 'sr-only' : undefined}>{item.label}</span>
      {item.to === REVIEW_PATH && badge && <ReviewCounter badge={badge} compact={compact} />}
    </NavLink>
  );
  if (!compact) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Árbol de secciones del panel: lo usan la barra lateral (desde `lg`, expandida o en íconos) y el
 * menú lateral del teléfono. Cada grupo es una lista con su encabezado, oculto a la vista pero no
 * al lector de pantalla en el modo íconos.
 */
export function AdminNavTree({
  badge,
  compact = false,
  onNavigate,
}: {
  badge: ReviewBadge | null;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {ADMIN_NAV.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          {group.label && (
            <h2
              className={cn(
                'px-3 text-xs font-semibold tracking-wide text-text-dim uppercase',
                compact && 'sr-only',
              )}
            >
              {group.label}
            </h2>
          )}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavItemLink item={item} badge={badge} compact={compact} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Botón «Contraer barra» / «Expandir barra» (D3): el estado se anuncia con `aria-expanded`. */
export function CollapseNavButton({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const label = collapsed ? 'Expandir barra' : 'Contraer barra';
  if (collapsed) {
    return (
      <IconButton
        variant="ghost"
        size="icon-sm"
        label={label}
        tooltipSide="right"
        aria-expanded={false}
        aria-controls="admin-sidebar-nav"
        onClick={onToggle}
      >
        <PanelLeftOpen aria-hidden />
      </IconButton>
    );
  }
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-expanded
      aria-controls="admin-sidebar-nav"
      onClick={onToggle}
    >
      <PanelLeftClose aria-hidden />
      {label}
    </Button>
  );
}
