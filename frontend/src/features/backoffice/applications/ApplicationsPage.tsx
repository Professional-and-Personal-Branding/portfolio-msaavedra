import { useQueryClient } from '@tanstack/react-query';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/shared/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { SESSION_QUERY_KEY } from '@/app/query-client';
import { formatCount } from '@/shared/i18n/plural';
import { isHttpError } from '@/shared/lib/api-client';
import { useJobPosting } from '../job-postings/use-job-postings-api';
import type {
  Application,
  CreateApplicationBody,
  RegisterApplicationBody,
  RegisterApplicationResult,
} from '../shared/admin-types';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { FilterSelect } from '../shared/FilterSelect';
import { ListToolbar } from '../shared/ListToolbar';
import { NoResults } from '../shared/NoResults';
import { PageHeader } from '../shared/PageHeader';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { notifyError, notifySuccess, useCuratedProfilesAdmin } from '../shared/use-admin-api';
import { useClearParams } from '../shared/use-clear-params';
import { useSearchParamText } from '../shared/use-search-param-text';
import { useViewParam } from '../shared/use-view-param';
import { APPLICATION_MESSAGES, registerErrorMessage } from './application-form';
import {
  DEFAULT_FILTER,
  FILTER_OPTIONS,
  FILTER_VALUES,
  filterStatuses,
  formatDay,
  formatInstant,
  matchesApplication,
  STATUS_LABELS,
  STATUS_BADGE,
  type StatusFilter,
} from './application-status';
import { ApplicationDialog } from './ApplicationDialog';
import { downloadApplicationsCsv } from './download-csv';
import {
  useApplications,
  useDeleteApplication,
  useRegisterApplication,
  useSaveApplication,
} from './use-applications-api';
import { prefillFromJobPosting, prefillFromProfile } from './registration-prefill';
import { IconButton } from '../shared/IconButton';
import { StatusBadge } from '../shared/StatusBadge';

interface Editing {
  /** Sin valor, el diálogo crea una postulación. */
  application?: Application;
}

const EXPORT_ERROR = 'No se pudo exportar. Intentá de nuevo.';

/** Parámetros de entrada al diálogo de alta: se quitan todos al cerrarlo (D10). */
const ENTRY_PARAMS = ['nueva', 'vacante', 'perfil'] as const;

/** CRM personal de postulaciones (change `add-application-tracking`). Solo panel: nada se publica. */
export function ApplicationsPage() {
  // Estado de la lista en la URL (D7 de `add-admin-list-toolbar`): `?estado=` se pide a la API y
  // `?q=` filtra en el cliente lo que ella devolvió. Ninguno pisa al otro ni a `?editar=`.
  const [filter, changeFilter] = useViewParam<StatusFilter>(
    'estado',
    FILTER_VALUES,
    DEFAULT_FILTER,
    { omitFallback: true },
  );
  const [query, setQuery] = useSearchParamText('q');
  const clearFilters = useClearParams(['q', 'estado']);
  // Entrada desde una vacante o desde Publicación (D10): `?nueva=1&vacante=&perfil=`.
  const [params] = useSearchParams();
  const clearEntry = useClearParams(ENTRY_PARAMS);
  const wantsNew = params.get('nueva') === '1';
  const postingParam = wantsNew ? params.get('vacante') : null;
  const profileParam = wantsNew ? params.get('perfil') : null;
  const posting = useJobPosting(postingParam);
  const profiles = useCuratedProfilesAdmin({ enabled: profileParam !== null });
  const statuses = filterStatuses(filter);
  const applications = useApplications(statuses);
  const save = useSaveApplication();
  const register = useRegisterApplication();
  const remove = useDeleteApplication();
  const client = useQueryClient();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [registered, setRegistered] = useState<RegisterApplicationResult | null>(null);

  const deferredQuery = useDeferredValue(query);
  const all = applications.data;
  const visible = useMemo(
    () => (all ? all.filter((application) => matchesApplication(application, deferredQuery)) : []),
    [all, deferredQuery],
  );

  const openDialog = (next: Editing) => {
    setApiError(null);
    setEditing(next);
  };

  // El alta que pide la URL espera a la vacante y a la lista de perfiles, así el formulario nace
  // ya precargado (los valores iniciales de React Hook Form se leen una sola vez).
  const entryReady =
    wantsNew &&
    (postingParam === null || !posting.isPending) &&
    (profileParam === null || !profiles.isPending);
  const entry = useMemo(() => {
    if (!entryReady) return null;
    const fromPosting = posting.data ? prefillFromJobPosting(posting.data) : {};
    const curatedProfileId = prefillFromProfile(profileParam, profiles.data ?? []);
    return {
      prefill: { ...fromPosting, ...(curatedProfileId ? { curatedProfileId } : {}) },
      jobPostingId: posting.data ? posting.data.id : null,
      createLinkByDefault: curatedProfileId !== '',
      notice: postingParam !== null && !posting.data ? APPLICATION_MESSAGES.postingNotFound : null,
    };
  }, [entryReady, posting.data, profiles.data, profileParam, postingParam]);

  const closeDialog = () => {
    setEditing(null);
    setRegistered(null);
    setApiError(null);
    if (wantsNew) clearEntry();
  };

  const handleSubmit = (body: CreateApplicationBody) => {
    setApiError(null);
    const id = editing?.application?.id;
    save.mutate(id === undefined ? { body } : { id, body }, {
      onSuccess: () => {
        notifySuccess(id === undefined ? 'Postulación creada' : 'Postulación actualizada');
        closeDialog();
      },
      onError: (error) => {
        // 422 y 409 son respuestas de negocio: se explican en el diálogo, que sigue abierto.
        if (isHttpError(error, 422)) setApiError(APPLICATION_MESSAGES.transition);
        else if (isHttpError(error, 409)) setApiError(APPLICATION_MESSAGES.shareLinkTaken);
        else notifyError(error);
      },
    });
  };

  const handleRegister = (body: RegisterApplicationBody) => {
    setApiError(null);
    register.mutate(body, {
      onSuccess: (result) => {
        // Con enlace, el diálogo pasa al paso «Listo»; sin él, se cierra con el aviso de siempre.
        if (result.application.shareLink) {
          setRegistered(result);
          return;
        }
        notifySuccess(
          result.created ? 'Postulación creada' : 'Esta postulación ya estaba registrada',
        );
        closeDialog();
      },
      onError: (error) => {
        const message = isHttpError(error)
          ? registerErrorMessage(error.status, error.message)
          : null;
        if (message) setApiError(message);
        else notifyError(error);
      },
    });
  };

  const handleDelete = (application: Application) => {
    remove.mutate(application.id, {
      onSuccess: () => notifySuccess('Postulación borrada'),
      onError: (error) => notifyError(error, 'No se pudo borrar'),
    });
  };

  const handleExport = () => {
    setExporting(true);
    downloadApplicationsCsv(statuses)
      .catch((error: unknown) => {
        // Sesión vencida: como en el resto del panel, se invalida y `RequireSession` manda al login.
        if (isHttpError(error, 401)) void client.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
        else toast.error(EXPORT_ERROR);
      })
      .finally(() => setExporting(false));
  };

  return (
    <>
      <PageHeader
        title="Postulaciones"
        description="Tu seguimiento de procesos: a quién te postulaste, en qué estado está y si abrieron el enlace que mandaste. Solo lo ves vos."
        actions={
          <>
            <Button variant="outline" onClick={handleExport} disabled={exporting}>
              <Download aria-hidden />
              Exportar CSV
            </Button>
            <Button onClick={() => openDialog({})}>
              <Plus aria-hidden />
              Nueva postulación
            </Button>
          </>
        }
      />

      {all && (
        <div className="mb-4">
          <ListToolbar
            searchLabel="Buscar postulaciones"
            placeholder="Empresa o puesto…"
            query={query}
            onQueryChange={setQuery}
            count={{
              shown: visible.length,
              total: all.length,
              noun: { one: 'postulación', other: 'postulaciones' },
            }}
          >
            <FilterSelect
              label="Estado"
              value={filter}
              options={FILTER_OPTIONS}
              onChange={changeFilter}
            />
          </ListToolbar>
        </div>
      )}

      {applications.isPending && <LoadingRows />}
      {applications.isError && (
        <ErrorPanel
          message={applications.error.message}
          onRetry={() => void applications.refetch()}
        />
      )}

      {applications.data?.length === 0 &&
        (filter === 'todas' ? (
          <EmptyState
            title="Todavía no registraste postulaciones"
            description="Registrá la primera para seguir cada proceso."
            action={
              <Button onClick={() => openDialog({})}>
                <Plus aria-hidden />
                Nueva postulación
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No hay postulaciones con este estado"
            description="Mostrá todas para ver el resto de tus postulaciones."
            action={
              <Button variant="outline" onClick={() => changeFilter('todas')}>
                Ver todas
              </Button>
            }
          />
        ))}

      {all && all.length > 0 && visible.length === 0 && (
        <NoResults query={query} onClear={clearFilters} />
      )}

      {visible.length > 0 && (
        <div className="surface p-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empresa y puesto</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Portal</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Enlace</TableHead>
                <TableHead>Postulada</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((application) => (
                <TableRow key={application.id}>
                  <TableCell className="max-w-64">
                    <p className="truncate font-semibold">
                      {application.jobUrl ? (
                        <a
                          href={application.jobUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-brand-ink hover:underline"
                        >
                          {application.company}
                        </a>
                      ) : (
                        application.company
                      )}
                    </p>
                    <p className="truncate text-xs text-text-muted">{application.role}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      icon={STATUS_BADGE[application.status].icon}
                      tone={STATUS_BADGE[application.status].tone}
                      label={STATUS_LABELS[application.status]}
                    />
                  </TableCell>
                  <TableCell>{application.portal ?? '—'}</TableCell>
                  <TableCell>{application.profileSlug ?? '—'}</TableCell>
                  <TableCell>
                    <OpenedCell application={application} />
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {application.appliedAt ? formatDay(application.appliedAt) : '—'}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <IconButton
                        variant="outline"
                        size="icon-sm"
                        label={`Editar ${application.company}`}
                        onClick={() => openDialog({ application })}
                      >
                        <Pencil aria-hidden />
                      </IconButton>
                      <ConfirmDialog
                        tone="destructive"
                        trigger={
                          <IconButton
                            variant="outline"
                            size="icon-sm"
                            label={`Borrar ${application.company}`}
                          >
                            <Trash2 aria-hidden />
                          </IconButton>
                        }
                        title="Borrar postulación"
                        description={`Se borrará la postulación a "${application.role}" en ${application.company}. Esta acción no se puede deshacer.`}
                        onConfirm={() => handleDelete(application)}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {(editing || entry) && (
        <ApplicationDialog
          key={editing ? (editing.application?.id ?? 'new') : 'entry'}
          application={editing?.application}
          prefill={editing ? undefined : entry?.prefill}
          jobPostingId={editing ? null : (entry?.jobPostingId ?? null)}
          createLinkByDefault={editing ? false : (entry?.createLinkByDefault ?? false)}
          notice={editing ? null : (entry?.notice ?? null)}
          saving={save.isPending || register.isPending}
          apiError={apiError}
          registered={registered}
          onSubmit={handleSubmit}
          onRegister={handleRegister}
          onOpenChange={(open) => !open && closeDialog()}
        />
      )}
    </>
  );
}

/** «Abierto el 12/11/2026» o «Sin abrir»; la cantidad de aperturas va en el `title` (D8). */
function OpenedCell({ application }: { application: Application }) {
  const link = application.shareLink;
  if (!link) return <span className="text-text-dim">—</span>;
  const opened = link.firstOpenedAt !== null;
  const opens = formatCount(link.opens, { one: 'apertura', other: 'aperturas' });
  return (
    <div title={opens} className="max-w-48">
      <p className="truncate text-xs text-text-muted">
        {link.label}
        {link.revoked && ' (revocado)'}
      </p>
      <p className={opened ? 'text-sm font-medium text-success-ink' : 'text-sm text-text-muted'}>
        {opened ? `Abierto el ${formatInstant(link.firstOpenedAt ?? '')}` : 'Sin abrir'}
      </p>
    </div>
  );
}
