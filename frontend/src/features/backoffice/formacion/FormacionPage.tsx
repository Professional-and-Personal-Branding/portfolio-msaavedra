import { Pencil, Plus } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/shared/components/ui/button';
import type {
  AdminCertification,
  AdminEducation,
  CreateCertificationBody,
  CreateEducationBody,
} from '../shared/admin-types';
import { HiddenBadge } from '../shared/HiddenBadge';
import { MoveHandle, MoveStatus } from '../shared/MoveHandle';
import { PageHeader } from '../shared/PageHeader';
import { RowDelete } from '../shared/RowDelete';
import { EmptyState, ErrorPanel, LoadingRows } from '../shared/states';
import { notifyError, notifySuccess } from '../shared/use-admin-api';
import { useEditParam } from '../shared/use-edit-param';
import { useMoveMode, type MoveMode } from '../shared/use-move-mode';
import { useReorderPending } from '../shared/use-reorder-mutation';
import { useRowFocusAfterRemoval } from '../shared/use-row-focus-after-removal';
import { VisibilitySwitch } from '../shared/VisibilitySwitch';
import { CertificationForm, EducationForm } from './FormacionForms';
import {
  toCertificationValues,
  toEducationValues,
  type CertificationFormValues,
  type EducationFormValues,
} from './formacion-form';
import {
  useCertifications,
  useDeleteCertification,
  useDeleteEducation,
  useEducation,
  useReorderCertifications,
  useReorderEducation,
  useSaveCertification,
  useSaveEducation,
  useSetCertificationVisibility,
  useSetEducationVisibility,
} from './use-formacion-api';
import { IconButton } from '../shared/IconButton';

interface Editing<V> {
  id?: string;
  values?: V;
  title: string;
}

/** Educación y certificaciones (spec `admin-content-management` § /admin/formacion). */
export function FormacionPage() {
  // Cada sección abre su propio ítem con `?editar=<id>`; el aviso «El ítem ya no existe.» lo da la
  // página porque es la única que ve las dos listas (los hooks de datos comparten caché).
  const education = useEducation();
  const certifications = useCertifications();
  useEditParam({
    ready: education.isSuccess && certifications.isSuccess,
    find: (id) =>
      education.data?.some((item) => item.id === id) ||
      certifications.data?.some((item) => item.id === id)
        ? true
        : undefined,
    onFound: () => undefined,
  });
  // Un solo modo mover para toda la pantalla: una fila a la vez, también entre las dos listas.
  const reorderEducation = useReorderEducation();
  const reorderCertifications = useReorderCertifications();
  const move = useMoveMode({
    onCommit: (scope, ids) =>
      scope === 'education'
        ? reorderEducation.mutate({ ids })
        : reorderCertifications.mutate({ ids }),
  });
  return (
    <>
      <PageHeader
        title="Formación"
        description="Títulos y certificaciones del sitio. Ocultá un item para sacarlo de la vista pública sin borrarlo."
      />
      <MoveStatus message={move.announcement} />
      <div className="flex flex-col gap-8">
        <EducationSection move={move} />
        <CertificationsSection move={move} />
      </div>
    </>
  );
}

function EducationSection({ move }: { move: MoveMode }) {
  const education = useEducation();
  const setVisibility = useSetEducationVisibility();
  const reorderPending = useReorderPending();
  const save = useSaveEducation();
  const remove = useDeleteEducation();
  const [editing, setEditing] = useState<Editing<EducationFormValues> | null>(null);

  const openEdit = (item: AdminEducation) =>
    setEditing({
      id: item.id,
      values: toEducationValues(item),
      title: `Editar ${item.degree.es}`,
    });
  useEditParam({
    ready: education.isSuccess,
    find: (id) => education.data?.find((item) => item.id === id),
    onFound: openEdit,
    reportMissing: false,
  });

  const handleSubmit = (body: CreateEducationBody) => {
    save.mutate(
      { id: editing?.id, body },
      {
        onSuccess: () => {
          notifySuccess(editing?.id ? 'Formación actualizada' : 'Formación creada');
          setEditing(null);
        },
        onError: (error) => notifyError(error),
      },
    );
  };

  // Foco después de borrar u ocultar desde el diálogo (D9 de `add-safe-delete-with-impact`).
  const emptyAction = useRef<HTMLButtonElement>(null);
  const rowIds = useMemo(() => (education.data ?? []).map((item) => item.id), [education.data]);
  const rowFocus = useRowFocusAfterRemoval(rowIds, () => emptyAction.current);

  const handleDelete = (item: AdminEducation) =>
    remove.mutate(item.id, {
      onSuccess: () => {
        notifySuccess('Formación borrada');
        move.announce(`${item.degree.es} se borró.`);
      },
      onError: (error) => {
        rowFocus.cancelRemoval(item.id);
        notifyError(error, 'No se pudo borrar');
      },
    });

  const hideInstead = (item: AdminEducation) =>
    setVisibility.setVisible({ id: item.id, visible: false, name: item.degree.es }, () =>
      notifySuccess(
        `${item.degree.es} quedó oculto. No se borró nada; volvé a mostrarlo con su interruptor.`,
      ),
    );

  return (
    <Section
      label="Educación"
      action={
        <Button onClick={() => setEditing({ title: 'Nueva formación' })}>
          <Plus aria-hidden />
          Nueva formación
        </Button>
      }
    >
      {education.isPending && <LoadingRows rows={2} />}
      {education.isError && (
        <ErrorPanel message={education.error.message} onRetry={() => void education.refetch()} />
      )}
      {education.data?.length === 0 && (
        <EmptyState
          title="Todavía no hay formación cargada"
          description="Creá la primera para que aparezca en el sitio."
          action={
            <Button ref={emptyAction} onClick={() => setEditing({ title: 'Nueva formación' })}>
              <Plus aria-hidden />
              Nueva formación
            </Button>
          }
        />
      )}
      {education.data && education.data.length > 0 && (
        <ul className="flex flex-col gap-2">
          {move.orderFor('education', education.data).map((item) => (
            <Row
              key={item.id}
              visible={item.visible}
              title={item.degree.es}
              subtitle={`${item.institution} · ${item.startDate} — ${
                item.inProgress ? 'en curso' : (item.endDate ?? '—')
              }`}
              order={item.order}
              controls={
                <RowControls
                  name={item.degree.es}
                  visible={item.visible}
                  visibilityPending={setVisibility.isPending(item.id)}
                  onVisibleChange={(next) =>
                    setVisibility.setVisible({ id: item.id, visible: next, name: item.degree.es })
                  }
                  move={
                    education.data.length >= 2 ? (
                      <MoveHandle
                        move={move}
                        scope="education"
                        id={item.id}
                        name={item.degree.es}
                        ids={education.data.map((entry) => entry.id)}
                        disabled={reorderPending}
                      />
                    ) : null
                  }
                />
              }
              onEdit={() => openEdit(item)}
              menu={
                <RowDelete
                  rowId={item.id}
                  name={item.degree.es}
                  focus={rowFocus}
                  title="Borrar formación"
                  description={`Se borrará "${item.degree.es}" de ${item.institution}. Esta acción no se puede deshacer; si solo querés sacarla del sitio, ocultala.`}
                  deleting={remove.isPending && remove.variables === item.id}
                  hide={{ visible: item.visible, onHide: () => hideInstead(item) }}
                  onConfirm={() => handleDelete(item)}
                />
              }
            />
          ))}
        </ul>
      )}

      {editing && (
        <EducationForm
          key={editing.id ?? 'new'}
          open
          title={editing.title}
          initialValues={editing.values}
          saving={save.isPending}
          onSubmit={handleSubmit}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </Section>
  );
}

function CertificationsSection({ move }: { move: MoveMode }) {
  const certifications = useCertifications();
  const setVisibility = useSetCertificationVisibility();
  const reorderPending = useReorderPending();
  const save = useSaveCertification();
  const remove = useDeleteCertification();
  const [editing, setEditing] = useState<Editing<CertificationFormValues> | null>(null);

  const openEdit = (item: AdminCertification) =>
    setEditing({
      id: item.id,
      values: toCertificationValues(item),
      title: `Editar ${item.name.es}`,
    });
  useEditParam({
    ready: certifications.isSuccess,
    find: (id) => certifications.data?.find((item) => item.id === id),
    onFound: openEdit,
    reportMissing: false,
  });

  const handleSubmit = (body: CreateCertificationBody) => {
    save.mutate(
      { id: editing?.id, body },
      {
        onSuccess: () => {
          notifySuccess(editing?.id ? 'Certificación actualizada' : 'Certificación creada');
          setEditing(null);
        },
        onError: (error) => notifyError(error),
      },
    );
  };

  const emptyAction = useRef<HTMLButtonElement>(null);
  const rowIds = useMemo(
    () => (certifications.data ?? []).map((item) => item.id),
    [certifications.data],
  );
  const rowFocus = useRowFocusAfterRemoval(rowIds, () => emptyAction.current);

  const handleDelete = (item: AdminCertification) =>
    remove.mutate(item.id, {
      onSuccess: () => {
        notifySuccess('Certificación borrada');
        move.announce(`${item.name.es} se borró.`);
      },
      onError: (error) => {
        rowFocus.cancelRemoval(item.id);
        notifyError(error, 'No se pudo borrar');
      },
    });

  const hideInstead = (item: AdminCertification) =>
    setVisibility.setVisible({ id: item.id, visible: false, name: item.name.es }, () =>
      notifySuccess(
        `${item.name.es} quedó oculta. No se borró nada; volvé a mostrarla con su interruptor.`,
      ),
    );

  return (
    <Section
      label="Certificaciones"
      action={
        <Button onClick={() => setEditing({ title: 'Nueva certificación' })}>
          <Plus aria-hidden />
          Nueva certificación
        </Button>
      }
    >
      {certifications.isPending && <LoadingRows rows={2} />}
      {certifications.isError && (
        <ErrorPanel
          message={certifications.error.message}
          onRetry={() => void certifications.refetch()}
        />
      )}
      {certifications.data?.length === 0 && (
        <EmptyState
          title="Todavía no hay certificaciones"
          description="Creá la primera para que aparezca en el sitio."
          action={
            <Button ref={emptyAction} onClick={() => setEditing({ title: 'Nueva certificación' })}>
              <Plus aria-hidden />
              Nueva certificación
            </Button>
          }
        />
      )}
      {certifications.data && certifications.data.length > 0 && (
        <ul className="flex flex-col gap-2">
          {move.orderFor('certifications', certifications.data).map((item) => (
            <Row
              key={item.id}
              visible={item.visible}
              title={item.name.es}
              subtitle={item.year ? `${item.issuer} · ${item.year}` : item.issuer}
              order={item.order}
              controls={
                <RowControls
                  name={item.name.es}
                  visible={item.visible}
                  visibilityPending={setVisibility.isPending(item.id)}
                  onVisibleChange={(next) =>
                    setVisibility.setVisible({ id: item.id, visible: next, name: item.name.es })
                  }
                  move={
                    certifications.data.length >= 2 ? (
                      <MoveHandle
                        move={move}
                        scope="certifications"
                        id={item.id}
                        name={item.name.es}
                        ids={certifications.data.map((entry) => entry.id)}
                        disabled={reorderPending}
                      />
                    ) : null
                  }
                />
              }
              onEdit={() => openEdit(item)}
              menu={
                <RowDelete
                  rowId={item.id}
                  name={item.name.es}
                  focus={rowFocus}
                  title="Borrar certificación"
                  description={`Se borrará "${item.name.es}". Esta acción no se puede deshacer; si solo querés sacarla del sitio, ocultala.`}
                  deleting={remove.isPending && remove.variables === item.id}
                  hide={{ visible: item.visible, onHide: () => hideInstead(item) }}
                  onConfirm={() => handleDelete(item)}
                />
              }
            />
          ))}
        </ul>
      )}

      {editing && (
        <CertificationForm
          key={editing.id ?? 'new'}
          open
          title={editing.title}
          initialValues={editing.values}
          saving={save.isPending}
          onSubmit={handleSubmit}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </Section>
  );
}

function Section({
  label,
  action,
  children,
}: {
  label: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-brand-2-ink">{label}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

interface RowProps {
  visible: boolean;
  title: string;
  subtitle: string;
  order: number;
  /** Switch de visibilidad y **Mover** de la fila. */
  controls: ReactNode;
  onEdit: () => void;
  /** Menú «Más» con **Borrar** y su confirmación. */
  menu: ReactNode;
}

function Row({ visible, title, subtitle, order, controls, onEdit, menu }: RowProps) {
  return (
    <li
      data-visible={visible}
      className={`${visible ? 'surface' : 'surface-hidden'} flex flex-wrap items-center gap-3 px-4 py-3`}
    >
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {!visible && <HiddenBadge />}
        </p>
        <p className="truncate text-sm text-text-muted">{subtitle}</p>
      </div>

      <span className="text-xs text-text-dim">orden {order}</span>

      {controls}

      <IconButton variant="outline" size="icon-sm" label={`Editar ${title}`} onClick={onEdit}>
        <Pencil aria-hidden />
      </IconButton>

      {menu}
    </li>
  );
}

interface RowControlsProps {
  name: string;
  visible: boolean;
  visibilityPending: boolean;
  onVisibleChange: (visible: boolean) => void;
  move: ReactNode;
}

/** Switch «Visible en el portafolio» y **Mover** de una fila de Formación. */
function RowControls({
  name,
  visible,
  visibilityPending,
  onVisibleChange,
  move,
}: RowControlsProps) {
  return (
    <>
      <VisibilitySwitch
        name={name}
        visible={visible}
        disabled={visibilityPending}
        onChange={onVisibleChange}
      />
      {move}
    </>
  );
}
