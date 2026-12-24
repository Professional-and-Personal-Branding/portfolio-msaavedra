import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/shared/components/ui/badge';
import { cn } from '@/shared/lib/utils';

export type StatusTone = 'muted' | 'brand' | 'brand-2' | 'success' | 'danger';

/** Color del texto por tono: las clases `*-ink` del tema, con su contraste AA ya validado. */
const STATUS_TONE_CLASS: Readonly<Record<StatusTone, string>> = {
  muted: 'text-text-muted',
  brand: 'text-brand-ink',
  'brand-2': 'text-brand-2-ink',
  success: 'text-success-ink',
  danger: 'text-danger-ink',
};

/**
 * Insignia de estado (D3 de `add-admin-ui-kit`): el significado va en el texto; el ícono
 * decorativo y el color lo refuerzan. Cada módulo mapea sus estados a un ícono y un tono.
 */
export function StatusBadge({
  icon: Icon,
  label,
  tone,
  className,
}: {
  icon: LucideIcon;
  label: string;
  tone: StatusTone;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn(STATUS_TONE_CLASS[tone], className)}>
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}
