import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from '@/shared/components/ui/toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { isHttpError } from '@/shared/lib/api-client';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { IconButton } from '../shared/IconButton';
import type { Application, ApplicationStatus, UpdateApplicationBody } from '../shared/admin-types';
import { adminKeys, notifyError, notifySuccess } from '../shared/use-admin-api';
import { APPLICATION_MESSAGES } from './application-form';
import { ACTIVE_STATUSES, formatDay, STATUS_LABELS } from './application-status';
import { addDays } from './follow-up';
import { SentSnapshotDialog } from './SentSnapshotDialog';
import { useSaveApplication } from './use-applications-api';

interface ApplicationRowMenuProps {
  application: Application;
  /** Día local `AAAA-MM-DD`: contra él se cuentan «En 3 días» y «En 1 semana». */
  today: string;
  /** Avisa a la pantalla que un cambio de la fila terminó bien (para devolver el foco). */
  onChanged: (id: string) => void;
}

/**
 * Menú «Seguimiento de <empresa>» de la fila (D8 de `add-application-follow-up`): pasar de estado
 * y posponer la próxima acción con un solo `PATCH` parcial, el mismo del diálogo. Sin
 * actualización optimista: el botón queda deshabilitado mientras el cambio está en vuelo y la
 * lista se vuelve a pedir al terminar. Pasar a *Aceptada* (estado final) pide confirmación.
 */
export function ApplicationRowMenu({ application, today, onChanged }: ApplicationRowMenuProps) {
  const client = useQueryClient();
  const save = useSaveApplication();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const queued = useRef<(() => void) | null>(null);
  const [confirmingAccepted, setConfirmingAccepted] = useState(false);
  const [viewingSent, setViewingSent] = useState(false);

  const active = ACTIVE_STATUSES.includes(application.status);
  const hasSent = application.sentSnapshot !== null && application.sentSnapshot.purgedAt === null;
  // En *Aceptada* no hay acciones: ni estados siguientes ni próxima acción.
  if (application.nextStatuses.length === 0 && !active) return null;

  const apply = (body: UpdateApplicationBody, success: string) => {
    save.mutate(
      { id: application.id, body },
      {
        onSuccess: () => {
          notifySuccess(success);
          onChanged(application.id);
        },
        onError: (error) => {
          // 422: otra pestaña cambió el estado; se avisa y se refresca para ver el real.
          if (isHttpError(error, 422)) {
            toast.error(APPLICATION_MESSAGES.transition);
            void client.invalidateQueries({ queryKey: adminKeys.applications });
          } else notifyError(error);
        },
      },
    );
  };

  const moveTo = (status: ApplicationStatus) =>
    apply({ status }, `${application.company}: ${STATUS_LABELS[status]}`);
  const planFor = (day: string | null) =>
    apply(
      { nextActionAt: day },
      day === null ? 'Próxima acción quitada' : `Próxima acción: ${formatDay(day)}`,
    );

  // Se encola y corre cuando el menú terminó de cerrarse, con el foco ya devuelto al botón.
  const defer = (action: () => void) => {
    queued.current = action;
  };

  return (
    <>
      {/* No modal: con `modal` Radix deja toda la pantalla `aria-hidden` con controles adentro. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <IconButton
            ref={trigger}
            variant="outline"
            size="icon-sm"
            label={`Seguimiento de ${application.company}`}
            disabled={save.isPending}
          >
            <CalendarClock aria-hidden />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => {
            const action = queued.current;
            if (!action) return;
            queued.current = null;
            event.preventDefault();
            trigger.current?.focus();
            action();
          }}
        >
          {application.nextStatuses.length > 0 && (
            <DropdownMenuGroup aria-label="Pasar a">
              <DropdownMenuLabel>Pasar a</DropdownMenuLabel>
              {application.nextStatuses.map((status) => (
                <DropdownMenuItem
                  key={status}
                  onSelect={() =>
                    defer(() =>
                      status === 'ACCEPTED' ? setConfirmingAccepted(true) : moveTo(status),
                    )
                  }
                >
                  {STATUS_LABELS[status]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
          {active && (
            <>
              {application.nextStatuses.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup aria-label="Próxima acción">
                <DropdownMenuLabel>Próxima acción</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => defer(() => planFor(addDays(today, 3)))}>
                  En 3 días
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => defer(() => planFor(addDays(today, 7)))}>
                  En 1 semana
                </DropdownMenuItem>
                {application.nextActionAt !== null && (
                  <DropdownMenuItem onSelect={() => defer(() => planFor(null))}>
                    Quitar próxima acción
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
            </>
          )}
          {hasSent && (
            <>
              {(application.nextStatuses.length > 0 || active) && <DropdownMenuSeparator />}
              <DropdownMenuItem onSelect={() => defer(() => setViewingSent(true))}>
                Ver versión enviada
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {viewingSent && (
        <SentSnapshotDialog application={application} onOpenChange={() => setViewingSent(false)} />
      )}
      <ConfirmDialog
        tone="neutral"
        open={confirmingAccepted}
        onOpenChange={setConfirmingAccepted}
        title="¿Marcar como Aceptada?"
        description="Es un estado final: después no se puede cambiar."
        confirmLabel="Marcar como Aceptada"
        onConfirm={() => moveTo('ACCEPTED')}
      />
    </>
  );
}
