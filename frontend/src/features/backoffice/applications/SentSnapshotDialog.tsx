import { Download, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import type { Application, SentSnapshot } from '../shared/admin-types';
import { LoadingRows } from '../shared/states';
import { formatInstant } from './application-status';
import {
  fieldLabel,
  LOCALE_LABELS,
  SECTION_LABELS,
  SENT_SNAPSHOT_MESSAGES,
  sentSnapshotFileName,
} from './sent-snapshot-labels';
import { useSentSnapshot } from './use-applications-api';

interface SentSnapshotDialogProps {
  application: Pick<Application, 'id' | 'company'>;
  onOpenChange: (open: boolean) => void;
}

/** Baja el documento enviado tal como llegó: sin otra petición (D11). */
function downloadSent(snapshot: SentSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot.document, null, 2)], {
    type: 'application/json',
  });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = sentSnapshotFileName(snapshot.sentSlug, snapshot.locale, snapshot.takenAt);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * «Versión enviada — <empresa>» (D11 de `add-sent-profile-snapshot`): lo que se guardó al pasar a
 * Postulada y qué cambió desde entonces, por sección. El servidor arma la comparación; acá solo se
 * pinta, con los nombres de las secciones y los campos en el lenguaje del panel.
 */
export function SentSnapshotDialog({ application, onOpenChange }: SentSnapshotDialogProps) {
  const query = useSentSnapshot(application.id);
  const snapshot = query.data;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Versión enviada — {application.company}</DialogTitle>
          <DialogDescription>
            {snapshot
              ? `Enviada el ${formatInstant(snapshot.takenAt)} · ${LOCALE_LABELS[snapshot.locale]} · perfil /${snapshot.sentSlug}`
              : 'Lo que guardamos al pasar a Postulada y qué cambió desde entonces.'}
          </DialogDescription>
        </DialogHeader>

        {query.isPending && <LoadingRows rows={3} />}

        {query.isError && (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-sm text-danger-ink">{SENT_SNAPSHOT_MESSAGES.loadFailed}</p>
            <Button type="button" variant="outline" onClick={() => void query.refetch()}>
              <RefreshCw aria-hidden />
              Reintentar
            </Button>
          </div>
        )}

        {snapshot && (
          <div className="flex flex-col gap-4">
            {snapshot.profileGone && (
              <p role="status" className="text-sm text-text-muted">
                {SENT_SNAPSHOT_MESSAGES.profileGone}
              </p>
            )}
            {snapshot.diff?.unchanged && (
              <p role="status" className="text-sm text-text-muted">
                {SENT_SNAPSHOT_MESSAGES.unchanged}
              </p>
            )}
            {snapshot.diff?.sections.map((section) => (
              <section key={section.section} aria-labelledby={`sent-${section.section}`}>
                <h3 id={`sent-${section.section}`} className="text-sm font-semibold">
                  {SECTION_LABELS[section.section]}
                </h3>
                <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-sm text-text-muted">
                  {section.added.map((item) => (
                    <li key={`a-${item}`}>{`Agregado: ${item}`}</li>
                  ))}
                  {section.removed.map((item) => (
                    <li key={`r-${item}`}>{`Quitado: ${item}`}</li>
                  ))}
                  {section.changed.map((change) => (
                    <li key={`c-${change.item}`}>
                      {section.section === 'basics'
                        ? `Cambió: ${change.fields.map(fieldLabel).join(', ')}`
                        : `Cambió: ${change.item} (${change.fields.map(fieldLabel).join(', ')})`}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <DialogFooter>
          {snapshot && (
            <Button type="button" variant="outline" onClick={() => downloadSent(snapshot)}>
              <Download aria-hidden />
              Descargar lo enviado
            </Button>
          )}
          <Button type="button" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
