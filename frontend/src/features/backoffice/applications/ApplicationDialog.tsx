import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Textarea } from '@/shared/components/ui/textarea';
import type {
  Application,
  CreateApplicationBody,
  RegisterApplicationBody,
  RegisterApplicationResult,
} from '../shared/admin-types';
import { shareLinkUrl, urlContextOf } from '../curated-profiles/share-link-url';
import { UnsavedChangesPrompt } from '../shared/UnsavedChangesPrompt';
import { useDialogDiscardGuard } from '../shared/use-dialog-discard-guard';
import { useCuratedProfilesAdmin, useShareLinks } from '../shared/use-admin-api';
import {
  APPLICATION_MESSAGES,
  createApplicationSchema,
  EMPTY_APPLICATION,
  toApplicationBody,
  toApplicationValues,
  toRegisterBody,
  type ApplicationFormValues,
} from './application-form';
import {
  ACTIVE_STATUSES,
  APPLICATION_STATUSES,
  formatInstant,
  localToday,
  STATUS_LABELS,
} from './application-status';
import { addDays } from './follow-up';
import { SentSnapshotDialog } from './SentSnapshotDialog';
import { keptMessage, purgedMessage, SENT_SNAPSHOT_MESSAGES } from './sent-snapshot-labels';

interface ApplicationDialogProps {
  /** La postulación que se edita; sin ella, el diálogo crea una. */
  application?: Application;
  saving: boolean;
  /** Mensaje de la API (422, 409…) que el diálogo muestra sin cerrarse. */
  apiError: string | null;
  onSubmit: (body: CreateApplicationBody) => void;
  /** Registro en un paso (D10): se usa con la casilla marcada o con una vacante. */
  onRegister?: (body: RegisterApplicationBody) => void;
  /** Alta precargada (D10): solo en modo alta. */
  prefill?: Partial<ApplicationFormValues>;
  /** Vacante de la que sale el alta; se manda como `jobPostingId`. */
  jobPostingId?: string | null;
  /** La casilla «Crear enlace de seguimiento» empieza marcada (si hay perfil). */
  createLinkByDefault?: boolean;
  /** Aviso que explica por qué el diálogo abrió sin precarga (vacante inexistente). */
  notice?: string | null;
  /** Resultado del registro: el diálogo pasa al paso «Listo» con el enlace para copiar. */
  registered?: RegisterApplicationResult | null;
  onOpenChange: (open: boolean) => void;
}

const SELECT_CLASS =
  'h-9 w-full rounded-theme-sm border border-border bg-bg px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Alta y edición de una postulación (D11 de `add-application-tracking`). React Hook Form + Zod con
 * las reglas del servidor; al editar, el selector de estado ofrece solo el actual y los
 * `nextStatuses` que manda la API (sin copiar la tabla de transiciones en el cliente).
 */
export function ApplicationDialog({
  application,
  saving,
  apiError,
  onSubmit,
  onRegister,
  prefill,
  jobPostingId = null,
  createLinkByDefault = false,
  notice = null,
  registered = null,
  onOpenChange,
}: ApplicationDialogProps) {
  const today = useMemo(() => localToday(), []);
  const schema = useMemo(() => createApplicationSchema(today), [today]);
  const initial = useMemo(
    () =>
      application ? toApplicationValues(application) : { ...EMPTY_APPLICATION, ...(prefill ?? {}) },
    [application, prefill],
  );
  // Una clave por apertura (D4): se conserva en errores, reautenticación y doble clic.
  const [registrationKey] = useState(() => crypto.randomUUID());
  const [viewingSent, setViewingSent] = useState(false);
  const [createLink, setCreateLink] = useState(
    () => !application && createLinkByDefault && initial.curatedProfileId !== '',
  );
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors, isDirty },
  } = useForm<ApplicationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  });
  const guard = useDialogDiscardGuard({
    dirty: isDirty,
    onClose: () => onOpenChange(false),
    saving,
  });

  const status = useWatch({ control, name: 'status' });
  const profileId = useWatch({ control, name: 'curatedProfileId' });

  const profiles = useCuratedProfilesAdmin();
  const links = useShareLinks(profileId === '' ? undefined : profileId);

  const isNew = !application;
  const createsLink = isNew && createLink && profileId !== '';
  // Con casilla o con vacante se registra: el estado queda fijo en *Por postular* (D10).
  const registering = isNew && onRegister !== undefined && (createsLink || jobPostingId !== null);

  const statuses = application
    ? [application.status, ...application.nextStatuses]
    : APPLICATION_STATUSES;

  // Versión enviada (D11): lo que ya hay guardado y lo que pasaría al elegir *Postulada*.
  const sent = application?.sentSnapshot ?? null;
  const liveSent = sent !== null && sent.purgedAt === null;
  const entersApplied = status === 'APPLIED' && (isNew || application?.status !== 'APPLIED');

  // Los enlaces `MANUAL` del perfil elegido; el propio de la postulación siempre figura aunque
  // la lista todavía no haya llegado.
  const manualLinks = (links.data ?? [])
    .filter((link) => link.kind === 'MANUAL')
    .map((link) => ({
      id: link.id,
      label: link.label,
      portal: link.portal,
      revoked: !!link.revokedAt,
    }));
  const own = application?.shareLink;
  if (
    own &&
    profileId === application?.curatedProfileId &&
    !manualLinks.some((l) => l.id === own.id)
  ) {
    manualLinks.push({ id: own.id, label: own.label, portal: null, revoked: own.revoked });
  }

  const statusField = register('status', {
    onChange: (event: { target: { value: string } }) => {
      const next = event.target.value;
      if (next === 'DRAFT') setValue('appliedAt', '', { shouldDirty: true });
      else if (getValues('appliedAt') === '') setValue('appliedAt', today, { shouldDirty: true });
    },
  });
  const profileField = register('curatedProfileId', {
    onChange: () => setValue('shareLinkId', '', { shouldDirty: true }),
  });
  const linkField = register('shareLinkId', {
    onChange: (event: { target: { value: string } }) => {
      const chosen = manualLinks.find((link) => link.id === event.target.value);
      if (chosen?.portal && getValues('portal').trim() === '') {
        setValue('portal', chosen.portal, { shouldDirty: true });
      }
    },
  });

  const submit = handleSubmit((values) => {
    if (registering && onRegister) {
      onRegister(
        toRegisterBody(values, { jobPostingId, createShareLink: createsLink, registrationKey }),
      );
    } else {
      onSubmit(toApplicationBody(values));
    }
  });

  if (registered?.application.shareLink) {
    const profile = (profiles.data ?? []).find(
      (candidate) => candidate.id === registered.application.curatedProfileId,
    );
    return (
      <RegisteredStep
        registered={registered}
        url={
          profile
            ? shareLinkUrl(urlContextOf(profile), registered.application.shareLink.code)
            : null
        }
        notice={
          profile?.archivedAt
            ? APPLICATION_MESSAGES.archivedProfile
            : profile?.visibility === 'PRIVATE'
              ? APPLICATION_MESSAGES.privateProfile
              : null
        }
        onDone={() => onOpenChange(false)}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(next) => !next && guard.requestClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{application ? 'Editar postulación' : 'Nueva postulación'}</DialogTitle>
          <DialogDescription>
            Los campos con * son obligatorios. Es un registro tuyo: nada de esto se publica.
          </DialogDescription>
          {application?.jobPosting && (
            <p className="text-sm text-text-muted">
              Registrada desde la vacante{' '}
              <Link
                to={`/admin/perfiles/desde-vacante?vacante=${encodeURIComponent(application.jobPosting.id)}`}
                className="font-medium text-brand-ink underline"
              >
                {application.jobPosting.title}
              </Link>
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-text-muted">
              {notice}
            </p>
          )}
        </DialogHeader>

        <form
          ref={(node) => guard.bindForm(node)}
          onSubmit={(event) => void submit(event)}
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="app-company" label="Empresa" required error={errors.company?.message}>
              <Input
                id="app-company"
                aria-invalid={errors.company ? true : undefined}
                aria-describedby={errors.company ? 'app-company-error' : undefined}
                {...register('company')}
              />
            </Field>
            <Field id="app-role" label="Puesto" required error={errors.role?.message}>
              <Input
                id="app-role"
                aria-invalid={errors.role ? true : undefined}
                aria-describedby={errors.role ? 'app-role-error' : undefined}
                {...register('role')}
              />
            </Field>
          </div>

          <Field id="app-jobUrl" label="URL de la vacante" error={errors.jobUrl?.message}>
            <Input
              id="app-jobUrl"
              inputMode="url"
              placeholder="https://empresa.example/jobs/1"
              aria-invalid={errors.jobUrl ? true : undefined}
              aria-describedby={errors.jobUrl ? 'app-jobUrl-error' : undefined}
              {...register('jobUrl')}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field id="app-status" label="Estado">
              {registering ? (
                <>
                  <Input
                    id="app-status"
                    readOnly
                    value={STATUS_LABELS.DRAFT}
                    aria-describedby="app-status-note"
                  />
                  <p id="app-status-note" className="text-xs text-text-dim">
                    {APPLICATION_MESSAGES.draftNote}
                  </p>
                </>
              ) : (
                <select id="app-status" className={SELECT_CLASS} {...statusField}>
                  {statuses.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {!registering && status !== 'DRAFT' && (
              <Field
                id="app-appliedAt"
                label="Fecha de postulación"
                error={errors.appliedAt?.message}
              >
                <Input
                  id="app-appliedAt"
                  type="date"
                  max={today}
                  aria-invalid={errors.appliedAt ? true : undefined}
                  aria-describedby={errors.appliedAt ? 'app-appliedAt-error' : undefined}
                  {...register('appliedAt')}
                />
              </Field>
            )}
            <Field id="app-portal" label="Portal" error={errors.portal?.message}>
              <Input
                id="app-portal"
                placeholder="linkedin"
                aria-invalid={errors.portal ? true : undefined}
                aria-describedby={errors.portal ? 'app-portal-error' : undefined}
                {...register('portal')}
              />
            </Field>
          </div>

          {!registering && ACTIVE_STATUSES.includes(status) && (
            <Field
              id="app-nextActionAt"
              label="Próxima acción"
              error={errors.nextActionAt?.message}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="app-nextActionAt"
                  type="date"
                  className="w-auto"
                  aria-invalid={errors.nextActionAt ? true : undefined}
                  aria-describedby={errors.nextActionAt ? 'app-nextActionAt-error' : undefined}
                  {...register('nextActionAt')}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setValue('nextActionAt', addDays(today, 3), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                >
                  En 3 días
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setValue('nextActionAt', addDays(today, 7), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                >
                  En 1 semana
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setValue('nextActionAt', '', { shouldDirty: true, shouldValidate: true })
                  }
                >
                  Quitar
                </Button>
              </div>
            </Field>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="app-profile" label="Perfil">
              <select id="app-profile" className={SELECT_CLASS} {...profileField}>
                <option value="">Sin perfil</option>
                {(profiles.data ?? []).map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.slug}
                  </option>
                ))}
              </select>
            </Field>
            {!registering && (
              <Field id="app-link" label="Enlace">
                <select
                  id="app-link"
                  className={SELECT_CLASS}
                  disabled={profileId === ''}
                  {...linkField}
                >
                  <option value="">Sin enlace</option>
                  {manualLinks.map((link) => (
                    <option key={link.id} value={link.id}>
                      {link.label}
                      {link.revoked ? ' (revocado)' : ''}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>

          {isNew && onRegister && (
            <div className="flex items-center gap-2">
              <input
                id="app-create-link"
                type="checkbox"
                className="size-4 accent-[var(--t-brand)]"
                checked={createsLink}
                disabled={profileId === ''}
                onChange={(event) => setCreateLink(event.target.checked)}
              />
              <Label htmlFor="app-create-link">Crear enlace de seguimiento</Label>
            </div>
          )}

          {entersApplied && !registering && (
            <SentSnapshotNote
              hasProfile={profileId !== ''}
              keptOn={liveSent ? formatInstant(sent.takenAt) : null}
              localeField={register('sentLocale')}
            />
          )}

          {application && !registering && (
            <SentSnapshotLine
              application={application}
              onView={() => setViewingSent(true)}
            />
          )}

          <Field id="app-notes" label="Notas" error={errors.notes?.message}>
            <Textarea
              id="app-notes"
              rows={4}
              aria-invalid={errors.notes ? true : undefined}
              aria-describedby={`app-notes-hint${errors.notes ? ' app-notes-error' : ''}`}
              {...register('notes')}
            />
            <p id="app-notes-hint" className="text-xs text-text-dim">
              No guardes datos de contacto de personas.
            </p>
          </Field>

          {apiError && (
            <p role="alert" className="text-sm text-danger-ink">
              {apiError}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={guard.requestClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando…' : registering ? 'Registrar' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
        <UnsavedChangesPrompt {...guard.promptProps} />
        {viewingSent && application && (
          <SentSnapshotDialog application={application} onOpenChange={() => setViewingSent(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Al elegir *Postulada* (D11): con perfil, el idioma de lo enviado y qué se va a guardar; sin
 * perfil, el aviso de que no se guarda; en una reapertura con versión vigente, que se conserva.
 */
function SentSnapshotNote({
  hasProfile,
  keptOn,
  localeField,
}: {
  hasProfile: boolean;
  keptOn: string | null;
  localeField: ReturnType<ReturnType<typeof useForm<ApplicationFormValues>>['register']>;
}) {
  if (!hasProfile) {
    return <p className="text-sm text-text-muted">{SENT_SNAPSHOT_MESSAGES.noProfile}</p>;
  }
  if (keptOn !== null) return <p className="text-sm text-text-muted">{keptMessage(keptOn)}</p>;
  return (
    <Field id="app-sentLocale" label="Idioma de lo enviado">
      <select
        id="app-sentLocale"
        className={SELECT_CLASS}
        aria-describedby="app-sentLocale-note"
        {...localeField}
      >
        <option value="">Automático</option>
        <option value="es">Español</option>
        <option value="en">English</option>
      </select>
      <p id="app-sentLocale-note" className="text-xs text-text-dim">
        {SENT_SNAPSHOT_MESSAGES.willSave}
      </p>
    </Field>
  );
}

/** Estado de la versión enviada de una postulación que se edita: vigente, purgada o ausente. */
function SentSnapshotLine({
  application,
  onView,
}: {
  application: Application;
  onView: () => void;
}) {
  const sent = application.sentSnapshot;
  if (sent === null) {
    if (application.status === 'DRAFT' || application.appliedAt === null) return null;
    return <p className="text-sm text-text-muted">{SENT_SNAPSHOT_MESSAGES.missing}</p>;
  }
  if (sent.purgedAt !== null) {
    return <p className="text-sm text-text-muted">{purgedMessage(formatInstant(sent.purgedAt))}</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-text-muted">
        {`Versión enviada el ${formatInstant(sent.takenAt)}`}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onView}>
        Ver qué cambió
      </Button>
    </div>
  );
}

/** Paso «Listo» (D11): el enlace de seguimiento listo para copiar, con el resultado de la copia. */
function RegisteredStep({
  registered,
  url,
  notice,
  onDone,
}: {
  registered: RegisterApplicationResult;
  url: string | null;
  notice: string | null;
  onDone: () => void;
}) {
  const [announcement, setAnnouncement] = useState('');
  const attempted = useRef(false);

  const copy = async () => {
    if (url === null) return;
    try {
      await navigator.clipboard.writeText(url);
      setAnnouncement(APPLICATION_MESSAGES.copied);
    } catch {
      setAnnouncement(APPLICATION_MESSAGES.copyFailed);
    }
  };

  // Un solo intento automático al entrar: algunos navegadores lo rechazan sin un gesto reciente.
  useEffect(() => {
    if (attempted.current || url === null) return;
    attempted.current = true;
    void copy();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al entrar en el paso
  }, [url]);

  return (
    <Dialog open onOpenChange={(next) => !next && onDone()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {registered.created
              ? 'Postulación registrada'
              : 'Esta postulación ya estaba registrada'}
          </DialogTitle>
          <DialogDescription>
            {registered.application.company} · {registered.application.role}. Usá este enlace en el
            envío: así sabés si lo abrieron.
          </DialogDescription>
        </DialogHeader>
        {url !== null && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="app-tracking-url">Enlace de seguimiento</Label>
            <Input id="app-tracking-url" readOnly value={url} onFocus={(e) => e.target.select()} />
          </div>
        )}
        {notice && <p className="text-sm text-text-muted">{notice}</p>}
        <p role="status" className="min-h-5 text-sm text-text-muted">
          {announcement}
        </p>
        <DialogFooter>
          {url !== null && (
            <Button type="button" variant="outline" onClick={() => void copy()}>
              Copiar enlace
            </Button>
          )}
          <Button type="button" onClick={onDone}>
            Listo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  id,
  label,
  required,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-brand-ink"> *</span>}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
