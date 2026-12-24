import { Clock } from '../../../../shared/domain/clock';
import { NotFoundError, ValidationError } from '../../../../shared/domain/errors';
import { Locale } from '../../../../shared/domain/i18n';
import {
  CuratedProfileResumeExporter,
  ExportedProfileResume,
  ExportedResumeDocument,
} from '../../../curated-profile/application/ports/curated-profile-resume-exporter';
import { fail, ok, Result } from '../../../../shared/domain/result';
import {
  ProfileViewRepository,
  ShareLinkOpens,
} from '../../../analytics/domain/repositories/profile-view.repository';
import { ApplicationStatus } from '../../domain/application-status';
import {
  Application,
  ApplicationProps,
  NewApplicationProps,
} from '../../domain/entities/application.entity';
import { ApplicationNotFoundError } from '../../domain/errors/application-not-found.error';
import { InvalidApplicationTransitionError } from '../../domain/errors/invalid-application-transition.error';
import { ShareLinkAlreadyTrackedError } from '../../domain/errors/share-link-already-tracked.error';
import {
  ApplicationReferenceReader,
  ReferencedShareLink,
} from '../../domain/repositories/application-reference.reader';
import {
  ApplicationRegistration,
  ApplicationRepository,
  ApplicationWithRefs,
  SentSnapshotWrite,
} from '../../domain/repositories/application.repository';
import {
  CreateApplicationUseCase,
  DeleteApplicationUseCase,
  ExportApplicationsUseCase,
  GetApplicationSummaryUseCase,
  GetApplicationUseCase,
  ListApplicationsUseCase,
  UpdateApplicationUseCase,
} from './application.use-cases';

function documentFor(locale: Locale): ExportedResumeDocument {
  return {
    $schema: 'x',
    basics: { name: 'Ada', label: locale === 'en' ? 'Backend engineer' : 'Ingeniera backend' },
    meta: { canonical: 'https://sitio.example/p', version: 'v1.0.0' },
  };
}

type CreateResult = Result<ApplicationWithRefs, ShareLinkAlreadyTrackedError>;

const T0 = new Date('2026-11-01T10:00:00Z');
const NOW = new Date('2026-11-20T15:30:00Z');
const clock: Clock = { now: () => NOW };

function props(over: Partial<ApplicationProps> = {}): ApplicationProps {
  return {
    id: 'a1',
    company: 'Globex',
    role: 'Backend Senior',
    jobUrl: null,
    portal: null,
    notes: null,
    status: 'APPLIED',
    appliedAt: '2026-11-01',
    statusChangedAt: T0,
    nextActionAt: null,
    curatedProfileId: null,
    shareLinkId: null,
    sentSnapshotAt: null,
    sentSnapshotPurgedAt: null,
    createdAt: T0,
    updatedAt: T0,
    ...over,
  };
}

function row(
  over: Partial<ApplicationProps> = {},
  slug: string | null = null,
): ApplicationWithRefs {
  const application = new Application(props(over));
  return {
    application,
    profileSlug: slug,
    jobPosting: null,
    shareLink: application.shareLinkId
      ? { id: application.shareLinkId, label: 'Enlace', code: 'abcdefghjk', revoked: false }
      : null,
  };
}

const LINK: ReferencedShareLink = {
  id: 'sl1',
  curatedProfileId: 'cp1',
  kind: 'MANUAL',
  label: 'Globex — RR. HH.',
  code: 'abcdefghjk',
  revokedAt: null,
};

/** Repositorios simulados: lo justo para observar qué escriben y cuántas veces consultan. */
function build(
  rows: ApplicationWithRefs[] = [],
  opts: {
    profiles?: string[];
    links?: ReferencedShareLink[];
    tracked?: string[];
    postingLanguage?: string | null;
    exporterFails?: 'notfound';
  } = {},
) {
  const store = new Map(rows.map((r) => [r.application.id, r]));
  const applications = {
    list: jest.fn((filter: { statuses?: readonly ApplicationStatus[] }) =>
      Promise.resolve(
        [...store.values()].filter(
          (r) => !filter.statuses?.length || filter.statuses.includes(r.application.status),
        ),
      ),
    ),
    findById: jest.fn((id: string) => Promise.resolve(store.get(id) ?? null)),
    create: jest.fn(
      (
        p: NewApplicationProps,
        _registration?: ApplicationRegistration,
        snap?: SentSnapshotWrite,
      ): Promise<CreateResult> =>
        Promise.resolve(
          ok({
            application: new Application({
              ...p,
              id: 'new',
              sentSnapshotAt: snap?.takenAt ?? null,
              sentSnapshotPurgedAt: null,
              createdAt: NOW,
              updatedAt: NOW,
            }),
            profileSlug: null,
            jobPosting: null,
            shareLink: p.shareLinkId
              ? { id: p.shareLinkId, label: 'Enlace', code: 'abcdefghjk', revoked: false }
              : null,
          }),
        ),
    ),
    update: jest.fn((application: Application, _snap?: SentSnapshotWrite) =>
      Promise.resolve(ok({ application, profileSlug: null, jobPosting: null, shareLink: null })),
    ),
    findByRegistrationKey: jest.fn(() => Promise.resolve(null)),
    delete: jest.fn((id: string) => Promise.resolve(store.delete(id))),
    countByStatus: jest.fn(() => Promise.resolve({})),
    isShareLinkTracked: jest.fn((id: string) => Promise.resolve((opts.tracked ?? []).includes(id))),
    findSentSnapshot: jest.fn(() => Promise.resolve(null)),
    purgeSentSnapshots: jest.fn(() => Promise.resolve(0)),
  } satisfies ApplicationRepository;
  const references = {
    findProfile: jest.fn((id: string) =>
      Promise.resolve((opts.profiles ?? ['cp1']).includes(id) ? { id, slug: `slug-${id}` } : null),
    ),
    findShareLink: jest.fn((id: string) =>
      Promise.resolve((opts.links ?? [LINK]).find((l) => l.id === id) ?? null),
    ),
    findJobPosting: jest.fn((id: string) =>
      Promise.resolve(
        opts.postingLanguage === undefined
          ? null
          : { id, title: 'Backend', language: opts.postingLanguage },
      ),
    ),
  } satisfies ApplicationReferenceReader;
  const resumes = {
    exportById: jest.fn(
      (input: {
        profileId: string;
        locale: Locale;
      }): Promise<Result<ExportedProfileResume, NotFoundError>> =>
        opts.exporterFails === 'notfound'
          ? Promise.resolve(fail(new NotFoundError('Perfil curado', input.profileId)))
          : Promise.resolve(
              ok({ slug: `slug-${input.profileId}`, document: documentFor(input.locale) }),
            ),
    ),
  } satisfies CuratedProfileResumeExporter;
  const views = {
    countOpensByShareLink: jest.fn((): Promise<ShareLinkOpens[]> => Promise.resolve([])),
  };
  return {
    applications,
    references,
    resumes,
    views,
    list: new ListApplicationsUseCase(
      applications,
      views as unknown as ProfileViewRepository,
      clock,
    ),
    get: new GetApplicationUseCase(applications, views as unknown as ProfileViewRepository, clock),
    create: new CreateApplicationUseCase(
      applications,
      references,
      resumes,
      views as unknown as ProfileViewRepository,
      clock,
    ),
    update: new UpdateApplicationUseCase(
      applications,
      references,
      resumes,
      views as unknown as ProfileViewRepository,
      clock,
    ),
    remove: new DeleteApplicationUseCase(applications),
    summary: new GetApplicationSummaryUseCase(applications),
    exporter: new ExportApplicationsUseCase(
      applications,
      views as unknown as ProfileViewRepository,
      clock,
    ),
  };
}

const NEW = { company: 'Globex', role: 'Backend Senior' };

describe('ListApplicationsUseCase (D8)', () => {
  it('pide las aperturas UNA vez con todos los ids no nulos', async () => {
    const rows = Array.from({ length: 10 }, (_, i) =>
      row({ id: `a${i}`, shareLinkId: i < 7 ? `sl${i}` : null }),
    );
    const t = build(rows);
    const list = await t.list.execute({});
    expect(list).toHaveLength(10);
    expect(t.views.countOpensByShareLink).toHaveBeenCalledTimes(1);
    expect(t.views.countOpensByShareLink).toHaveBeenCalledWith([
      'sl0',
      'sl1',
      'sl2',
      'sl3',
      'sl4',
      'sl5',
      'sl6',
    ]);
    expect(t.applications.list).toHaveBeenCalledTimes(1);
  });

  it('no pide aperturas si ninguna postulación tiene enlace', async () => {
    const t = build([row({ id: 'a1' }), row({ id: 'a2' })]);
    await t.list.execute({});
    expect(t.views.countOpensByShareLink).not.toHaveBeenCalled();
  });

  it('completa opens, firstOpenedAt y lastOpenedAt; sin visitas queda en 0 y null', async () => {
    const t = build([row({ id: 'a1', shareLinkId: 'sl1' }), row({ id: 'a2', shareLinkId: 'sl2' })]);
    t.views.countOpensByShareLink.mockResolvedValue([
      {
        shareLinkId: 'sl1',
        opens: 2,
        firstOpenedAt: new Date('2026-11-03T09:00:00Z'),
        lastOpenedAt: new Date('2026-11-05T09:00:00Z'),
      },
    ]);
    const [first, second] = await t.list.execute({});
    expect(first.shareLink).toMatchObject({
      opens: 2,
      firstOpenedAt: '2026-11-03T09:00:00.000Z',
      lastOpenedAt: '2026-11-05T09:00:00.000Z',
    });
    expect(second.shareLink).toMatchObject({ opens: 0, firstOpenedAt: null, lastOpenedAt: null });
  });

  it('pasa el filtro de estados al repositorio y trae nextStatuses', async () => {
    const t = build([row({ id: 'a1', status: 'APPLIED' }), row({ id: 'a2', status: 'REJECTED' })]);
    const list = await t.list.execute({ statuses: ['APPLIED'] });
    expect(t.applications.list).toHaveBeenCalledWith({ statuses: ['APPLIED'] });
    expect(list.map((a) => a.id)).toEqual(['a1']);
    expect(list[0].nextStatuses).toEqual(['INTERVIEWING', 'OFFER', 'REJECTED', 'WITHDRAWN']);
  });
});

describe('GetApplicationUseCase', () => {
  it('id inexistente → ApplicationNotFoundError', async () => {
    const result = await build().get.execute({ id: 'nope' });
    expect(!result.ok && result.error).toBeInstanceOf(ApplicationNotFoundError);
  });

  it('una postulación con enlace pide las aperturas con un solo id', async () => {
    const t = build([row({ shareLinkId: 'sl1' })]);
    await t.get.execute({ id: 'a1' });
    expect(t.views.countOpensByShareLink).toHaveBeenCalledWith(['sl1']);
  });
});

describe('CreateApplicationUseCase (D7)', () => {
  it('crea con el reloj: statusChangedAt y appliedAt salen de NOW', async () => {
    const t = build();
    const result = await t.create.execute({ ...NEW, status: 'APPLIED' });
    expect(result.ok).toBe(true);
    const written = t.applications.create.mock.calls[0][0];
    expect(written.statusChangedAt).toEqual(NOW);
    expect(written.appliedAt).toBe('2026-11-20');
  });

  it('campos inválidos → ValidationError sin escribir', async () => {
    const t = build();
    const result = await t.create.execute({ company: '', role: 'x' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('perfil inexistente → ValidationError sin escribir', async () => {
    const t = build();
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'zzz' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('enlace de otro perfil → ValidationError sin escribir', async () => {
    const t = build([], { profiles: ['cp1', 'cp2'] });
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'cp2', shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('enlace LINKEDIN_POST → ValidationError sin escribir', async () => {
    const t = build([], { links: [{ ...LINK, kind: 'LINKEDIN_POST' }] });
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'cp1', shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('enlace sin perfil → ValidationError sin escribir', async () => {
    const t = build();
    const result = await t.create.execute({ ...NEW, shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('enlace inexistente → ValidationError sin escribir', async () => {
    const t = build([], { links: [] });
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'cp1', shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('enlace revocado del perfil se acepta', async () => {
    const t = build([], { links: [{ ...LINK, revokedAt: T0 }] });
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'cp1', shareLinkId: 'sl1' });
    expect(result.ok).toBe(true);
  });

  it('enlace ya rastreado → ShareLinkAlreadyTrackedError sin escribir', async () => {
    const t = build([], { tracked: ['sl1'] });
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'cp1', shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ShareLinkAlreadyTrackedError);
    expect(t.applications.create).not.toHaveBeenCalled();
  });

  it('si la unicidad salta en la escritura, propaga el conflicto', async () => {
    const t = build();
    t.applications.create.mockResolvedValueOnce(fail(new ShareLinkAlreadyTrackedError()));
    const result = await t.create.execute({ ...NEW, curatedProfileId: 'cp1', shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ShareLinkAlreadyTrackedError);
  });
});

describe('UpdateApplicationUseCase (D9)', () => {
  it('id inexistente → ApplicationNotFoundError', async () => {
    const result = await build().update.execute({ id: 'nope', notes: 'x' });
    expect(!result.ok && result.error).toBeInstanceOf(ApplicationNotFoundError);
  });

  it('transición inválida con otros campos → error y no llama a update', async () => {
    const t = build([row({ status: 'DRAFT', appliedAt: null })]);
    const result = await t.update.execute({ id: 'a1', notes: 'nueva', status: 'OFFER' });
    expect(!result.ok && result.error).toBeInstanceOf(InvalidApplicationTransitionError);
    expect(t.applications.update).not.toHaveBeenCalled();
  });

  it('cambia notas y estado en una sola escritura con el reloj', async () => {
    const t = build([row({ status: 'APPLIED' })]);
    const result = await t.update.execute({ id: 'a1', notes: 'llamaron', status: 'INTERVIEWING' });
    expect(result.ok).toBe(true);
    expect(t.applications.update).toHaveBeenCalledTimes(1);
    const saved = t.applications.update.mock.calls[0][0];
    expect(saved.notes).toBe('llamaron');
    expect(saved.status).toBe('INTERVIEWING');
    expect(saved.statusChangedAt).toEqual(NOW);
  });

  it('salir de DRAFT sin fecha la fija con el reloj', async () => {
    const t = build([row({ status: 'DRAFT', appliedAt: null })]);
    await t.update.execute({ id: 'a1', status: 'APPLIED' });
    expect(t.applications.update.mock.calls[0][0].appliedAt).toBe('2026-11-20');
  });

  it('el mismo estado no cambia statusChangedAt', async () => {
    const t = build([row({ status: 'APPLIED' })]);
    await t.update.execute({ id: 'a1', status: 'APPLIED', notes: 'x' });
    expect(t.applications.update.mock.calls[0][0].statusChangedAt).toEqual(T0);
  });

  it('un campo inválido → ValidationError sin escribir', async () => {
    const t = build([row()]);
    const result = await t.update.execute({ id: 'a1', jobUrl: 'ftp://x' });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.update).not.toHaveBeenCalled();
  });

  it('quitar el perfil sin quitar el enlace → ValidationError', async () => {
    const t = build([row({ curatedProfileId: 'cp1', shareLinkId: 'sl1' })]);
    const result = await t.update.execute({ id: 'a1', curatedProfileId: null });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.update).not.toHaveBeenCalled();
  });

  it('quitar perfil y enlace juntos se acepta', async () => {
    const t = build([row({ curatedProfileId: 'cp1', shareLinkId: 'sl1' })]);
    const result = await t.update.execute({ id: 'a1', curatedProfileId: null, shareLinkId: null });
    expect(result.ok).toBe(true);
  });

  it('un enlace tomado por otra postulación → ShareLinkAlreadyTrackedError', async () => {
    const t = build([row({ curatedProfileId: 'cp1' })], { tracked: ['sl1'] });
    const result = await t.update.execute({ id: 'a1', shareLinkId: 'sl1' });
    expect(!result.ok && result.error).toBeInstanceOf(ShareLinkAlreadyTrackedError);
    expect(t.applications.isShareLinkTracked).toHaveBeenCalledWith('sl1', 'a1');
  });

  it('un PATCH que no toca los vínculos no consulta el lector de referencias', async () => {
    const t = build([row({ curatedProfileId: 'cp1', shareLinkId: 'sl1' })]);
    await t.update.execute({ id: 'a1', notes: 'x' });
    expect(t.references.findProfile).not.toHaveBeenCalled();
    expect(t.references.findShareLink).not.toHaveBeenCalled();
  });
});

describe('UpdateApplicationUseCase — próxima acción (D2, D3)', () => {
  it('PATCH { status: WITHDRAWN, nextActionAt } → ValidationError sin llamar a update', async () => {
    const t = build([row({ status: 'APPLIED' })]);
    const result = await t.update.execute({
      id: 'a1',
      status: 'WITHDRAWN',
      nextActionAt: '2026-11-30',
    });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
    expect(t.applications.update).not.toHaveBeenCalled();
  });

  it('PATCH { status: REJECTED } guarda con nextActionAt null', async () => {
    const t = build([row({ status: 'INTERVIEWING', nextActionAt: '2026-11-25' })]);
    const result = await t.update.execute({ id: 'a1', status: 'REJECTED' });
    expect(result.ok && result.value.nextActionAt).toBeNull();
    expect(t.applications.update.mock.calls[0][0].nextActionAt).toBeNull();
  });

  it('PATCH { nextActionAt } fija la fecha sin tocar statusChangedAt', async () => {
    const t = build([row({ status: 'APPLIED' })]);
    const result = await t.update.execute({ id: 'a1', nextActionAt: '2026-11-23' });
    expect(result.ok && result.value.nextActionAt).toBe('2026-11-23');
    expect(t.applications.update.mock.calls[0][0].statusChangedAt).toEqual(T0);
  });

  it('una fecha lejana o inválida → ValidationError sin escribir', async () => {
    const t = build([row({ status: 'APPLIED' })]);
    expect((await t.update.execute({ id: 'a1', nextActionAt: '2028-01-10' })).ok).toBe(false);
    expect((await t.update.execute({ id: 'a1', nextActionAt: '2026-02-30' })).ok).toBe(false);
    expect(t.applications.update).not.toHaveBeenCalled();
  });

  it('stale con el reloj fijo: APPLIED desde hace 19 días está estancada y cambiar de estado la reinicia', async () => {
    const t = build([row({ status: 'APPLIED' })]);
    const listed = await t.list.execute({});
    expect(listed[0].stale).toBe(true);
    const moved = await t.update.execute({ id: 'a1', status: 'INTERVIEWING' });
    expect(moved.ok && moved.value.stale).toBe(false);
  });
});

describe('CreateApplicationUseCase — próxima acción', () => {
  it('guarda nextActionAt y rechaza una cerrada con fecha', async () => {
    const t = build();
    const ok1 = await t.create.execute({ ...NEW, status: 'APPLIED', nextActionAt: '2026-11-25' });
    expect(ok1.ok && ok1.value.nextActionAt).toBe('2026-11-25');
    const bad = await t.create.execute({ ...NEW, status: 'ACCEPTED', nextActionAt: '2026-11-25' });
    expect(bad.ok).toBe(false);
  });
});

describe('DeleteApplicationUseCase', () => {
  it('borra y luego da ApplicationNotFoundError', async () => {
    const t = build([row()]);
    expect((await t.remove.execute({ id: 'a1' })).ok).toBe(true);
    const again = await t.remove.execute({ id: 'a1' });
    expect(!again.ok && again.error).toBeInstanceOf(ApplicationNotFoundError);
  });
});

describe('GetApplicationSummaryUseCase', () => {
  it('completa los siete estados con ceros y calcula active', async () => {
    const t = build();
    t.applications.countByStatus.mockResolvedValue({ APPLIED: 2, OFFER: 1, REJECTED: 3 });
    expect(await t.summary.execute()).toEqual({
      byStatus: {
        DRAFT: 0,
        APPLIED: 2,
        INTERVIEWING: 0,
        OFFER: 1,
        ACCEPTED: 0,
        REJECTED: 3,
        WITHDRAWN: 0,
      },
      active: 3,
    });
  });

  it('sin filas: todo en cero', async () => {
    const result = await build().summary.execute();
    expect(result.active).toBe(0);
    expect(Object.keys(result.byStatus)).toHaveLength(7);
  });
});

describe('ExportApplicationsUseCase (D10)', () => {
  it('el nombre lleva la fecha UTC del reloj y el CSV parte con BOM y la cabecera', async () => {
    const t = build([row({ company: '=1+1' })]);
    const { filename, csv } = await t.exporter.execute({ statuses: ['APPLIED'] });
    expect(filename).toBe('postulaciones-2026-11-20.csv');
    expect(csv.startsWith('﻿"Empresa","Puesto","Estado"')).toBe(true);
    expect(csv).toContain('"\'=1+1"');
    expect(t.applications.list).toHaveBeenCalledWith({ statuses: ['APPLIED'] });
  });
});

describe('Versión enviada al pasar a Postulada (D1 a D4)', () => {
  const draft = () => row({ id: 'd1', status: 'DRAFT', appliedAt: null, curatedProfileId: 'cp1' });

  it('DRAFT → APPLIED con perfil: exporta una vez y escribe el sobre junto con el estado', async () => {
    const t = build([draft()]);
    const result = await t.update.execute({ id: 'd1', status: 'APPLIED', sentLocale: 'en' });
    expect(result.ok && result.value.sentSnapshot).toEqual({
      takenAt: NOW.toISOString(),
      purgedAt: null,
    });
    expect(t.resumes.exportById).toHaveBeenCalledTimes(1);
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'en' });
    expect(t.applications.update).toHaveBeenCalledTimes(1);
    const [application, write] = t.applications.update.mock.calls[0];
    expect(application.status).toBe('APPLIED');
    expect(write?.takenAt).toEqual(NOW);
    expect(write?.payload).toMatchObject({ v: 1, locale: 'en', curatedProfileId: 'cp1' });
    expect(Object.keys(write?.payload ?? {})).toEqual([
      'v',
      'locale',
      'curatedProfileId',
      'slug',
      'document',
    ]);
  });

  it('sin sentLocale ni vacante: español', async () => {
    const t = build([draft()]);
    await t.update.execute({ id: 'd1', status: 'APPLIED' });
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'es' });
    expect(t.references.findJobPosting).not.toHaveBeenCalled();
  });

  it('sin sentLocale y con una vacante en inglés: inglés', async () => {
    const base = draft();
    const t = build([{ ...base, jobPosting: { id: 'jp1', title: 'Backend' } }], {
      postingLanguage: 'en',
    });
    await t.update.execute({ id: 'd1', status: 'APPLIED' });
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'en' });
  });

  it('con sentLocale no consulta la vacante', async () => {
    const base = draft();
    const t = build([{ ...base, jobPosting: { id: 'jp1', title: 'Backend' } }], {
      postingLanguage: 'en',
    });
    await t.update.execute({ id: 'd1', status: 'APPLIED', sentLocale: 'es' });
    expect(t.references.findJobPosting).not.toHaveBeenCalled();
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'es' });
  });

  it('sin perfil no exporta ni escribe sobre', async () => {
    const t = build([row({ id: 'd1', status: 'DRAFT', appliedAt: null })]);
    const result = await t.update.execute({ id: 'd1', status: 'APPLIED' });
    expect(result.ok && result.value.sentSnapshot).toBeNull();
    expect(t.resumes.exportById).not.toHaveBeenCalled();
    expect(t.applications.update.mock.calls[0][1]).toBeUndefined();
  });

  it('el perfil vinculado en el mismo pedido es el que se captura', async () => {
    const t = build([row({ id: 'd1', status: 'DRAFT', appliedAt: null })]);
    await t.update.execute({ id: 'd1', status: 'APPLIED', curatedProfileId: 'cp1' });
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'es' });
  });

  it('vincular un perfil después, con la postulación ya en APPLIED, no captura', async () => {
    const t = build([row({ id: 'a1', status: 'APPLIED' })]);
    const result = await t.update.execute({ id: 'a1', curatedProfileId: 'cp1' });
    expect(result.ok && result.value.sentSnapshot).toBeNull();
    expect(t.resumes.exportById).not.toHaveBeenCalled();
  });

  it('el mismo estado o un cambio de otros campos no captura; sentLocale se ignora', async () => {
    const t = build([row({ id: 'a1', status: 'APPLIED', curatedProfileId: 'cp1' })]);
    await t.update.execute({ id: 'a1', status: 'APPLIED', notes: 'x', sentLocale: 'en' });
    expect(t.resumes.exportById).not.toHaveBeenCalled();
  });

  it('reabrir con una versión vigente la conserva (no exporta)', async () => {
    const t = build([
      row({
        id: 'r1',
        status: 'REJECTED',
        curatedProfileId: 'cp1',
        sentSnapshotAt: T0,
        sentSnapshotPurgedAt: null,
      }),
    ]);
    const result = await t.update.execute({ id: 'r1', status: 'APPLIED' });
    expect(result.ok && result.value.sentSnapshot?.takenAt).toBe(T0.toISOString());
    expect(t.resumes.exportById).not.toHaveBeenCalled();
  });

  it('reabrir con la versión purgada captura de nuevo y borra purgedAt', async () => {
    const t = build([
      row({
        id: 'r1',
        status: 'REJECTED',
        curatedProfileId: 'cp1',
        sentSnapshotAt: T0,
        sentSnapshotPurgedAt: T0,
      }),
    ]);
    const result = await t.update.execute({ id: 'r1', status: 'APPLIED' });
    expect(result.ok && result.value.sentSnapshot).toEqual({
      takenAt: NOW.toISOString(),
      purgedAt: null,
    });
    expect(t.resumes.exportById).toHaveBeenCalledTimes(1);
  });

  it('si el perfil desapareció (NotFoundError) guarda la transición sin versión', async () => {
    const t = build([draft()], { exporterFails: 'notfound' });
    const result = await t.update.execute({ id: 'd1', status: 'APPLIED' });
    expect(result.ok && result.value.status).toBe('APPLIED');
    expect(result.ok && result.value.sentSnapshot).toBeNull();
    expect(t.applications.update.mock.calls[0][1]).toBeUndefined();
  });

  it('un error inesperado del exportador se propaga y no escribe nada', async () => {
    const t = build([draft()]);
    t.resumes.exportById.mockRejectedValueOnce(new Error('base caída'));
    await expect(t.update.execute({ id: 'd1', status: 'APPLIED' })).rejects.toThrow('base caída');
    expect(t.applications.update).not.toHaveBeenCalled();
  });

  it('el alta en APPLIED con perfil captura; en INTERVIEWING o sin perfil, no', async () => {
    const t = build();
    const applied = await t.create.execute({ ...NEW, status: 'APPLIED', curatedProfileId: 'cp1' });
    expect(applied.ok && applied.value.sentSnapshot?.takenAt).toBe(NOW.toISOString());
    expect(t.resumes.exportById).toHaveBeenCalledTimes(1);

    const interviewing = await t.create.execute({
      ...NEW,
      status: 'INTERVIEWING',
      curatedProfileId: 'cp1',
    });
    expect(interviewing.ok && interviewing.value.sentSnapshot).toBeNull();
    const noProfile = await t.create.execute({ ...NEW, status: 'APPLIED' });
    expect(noProfile.ok && noProfile.value.sentSnapshot).toBeNull();
    expect(t.resumes.exportById).toHaveBeenCalledTimes(1);
  });

  it('un alta inválida no exporta', async () => {
    const t = build();
    await t.create.execute({ company: '', role: 'x', status: 'APPLIED', curatedProfileId: 'cp1' });
    expect(t.resumes.exportById).not.toHaveBeenCalled();
  });
});
