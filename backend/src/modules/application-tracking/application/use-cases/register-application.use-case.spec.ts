import { Clock } from '../../../../shared/domain/clock';
import { ConflictError, NotFoundError } from '../../../../shared/domain/errors';
import { fail, ok } from '../../../../shared/domain/result';
import { ShareLinkIssuer } from '../../../curated-profile/application/ports/share-link-issuer';
import { ProfileViewRepository } from '../../../analytics/domain/repositories/profile-view.repository';
import { Application, NewApplicationProps } from '../../domain/entities/application.entity';
import { ApplicationNotFoundError } from '../../domain/errors/application-not-found.error';
import { RegistrationKeyTakenError } from '../../domain/errors/registration-key-taken.error';
import { ApplicationReferenceReader } from '../../domain/repositories/application-reference.reader';
import {
  ApplicationRegistration,
  ApplicationRepository,
  ApplicationWithRefs,
} from '../../domain/repositories/application.repository';
import { RegisterApplicationUseCase } from './register-application.use-case';

const NOW = new Date('2026-12-24T10:00:00Z');
const clock: Clock = { now: () => NOW };
const KEY = '3f2b8c1e-5d4a-4b7e-9c11-0a1b2c3d4e5f';

const BASE = {
  company: 'Globex',
  role: 'Backend Senior',
  curatedProfileId: 'cp1',
  jobPostingId: 'jp1',
  createShareLink: true,
  registrationKey: KEY,
};

function build(opts: { issue?: ShareLinkIssuer['issue'] } = {}) {
  const store = new Map<string, ApplicationWithRefs>();
  const keys = new Map<string, string>();
  const calls: string[] = [];
  let seq = 0;
  const applications = {
    list: jest.fn(),
    findById: jest.fn(),
    countByStatus: jest.fn(),
    isShareLinkTracked: jest.fn(),
    findSentSnapshot: jest.fn(),
    purgeSentSnapshots: jest.fn(),
    findByRegistrationKey: jest.fn((key: string) => {
      const id = keys.get(key);
      return Promise.resolve(id ? (store.get(id) ?? null) : null);
    }),
    create: jest.fn((props: NewApplicationProps, registration?: ApplicationRegistration) => {
      calls.push('create');
      if (registration && keys.has(registration.registrationKey)) {
        return Promise.resolve(fail(new RegistrationKeyTakenError()));
      }
      seq += 1;
      const application = new Application({
        ...props,
        id: `a${seq}`,
        sentSnapshotAt: null,
        sentSnapshotPurgedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      });
      const row: ApplicationWithRefs = {
        application,
        profileSlug: 'ejemplo-backend',
        jobPosting: registration?.jobPostingId
          ? { id: registration.jobPostingId, title: 'Backend Senior' }
          : null,
        shareLink: null,
      };
      store.set(application.id, row);
      if (registration) keys.set(registration.registrationKey, application.id);
      return Promise.resolve(ok(row));
    }),
    update: jest.fn((application: Application) => {
      calls.push('update');
      const row = store.get(application.id);
      if (!row) return Promise.resolve(fail(new ApplicationNotFoundError(application.id)));
      const next: ApplicationWithRefs = {
        ...row,
        application,
        shareLink: application.shareLinkId
          ? { id: application.shareLinkId, label: 'x', code: 'abcdefghjk', revoked: false }
          : null,
      };
      store.set(application.id, next);
      return Promise.resolve(ok(next));
    }),
    delete: jest.fn((id: string) => {
      calls.push('delete');
      return Promise.resolve(store.delete(id));
    }),
  } satisfies ApplicationRepository;
  const references = {
    findProfile: jest.fn((id: string) =>
      Promise.resolve(id === 'cp1' ? { id, slug: 'ejemplo-backend' } : null),
    ),
    findShareLink: jest.fn(),
    findJobPosting: jest.fn((id: string) =>
      Promise.resolve(id === 'jp1' ? { id, title: 'Backend Senior', language: null } : null),
    ),
  } satisfies ApplicationReferenceReader;
  const issue = jest.fn(
    opts.issue ??
      ((input: Parameters<ShareLinkIssuer['issue']>[0]) => {
        calls.push('issue');
        return Promise.resolve(ok({ id: `sl-${input.label}`, code: 'abcdefghjk' }));
      }),
  );
  const views = {
    countOpensByShareLink: jest.fn(() => Promise.resolve([])),
  };
  const useCase = new RegisterApplicationUseCase(
    applications,
    references,
    { issue },
    views as unknown as ProfileViewRepository,
    clock,
  );
  return { useCase, applications, references, issue, store, keys, calls };
}

describe('RegisterApplicationUseCase', () => {
  it('alta sin enlace: DRAFT sin fecha, con la vacante y sin emitir nada', async () => {
    const { useCase, issue, calls } = build();
    const result = await useCase.execute({
      ...BASE,
      curatedProfileId: null,
      createShareLink: false,
    });
    expect(result.ok && result.value.created).toBe(true);
    expect(result.ok && result.value.application).toMatchObject({
      status: 'DRAFT',
      appliedAt: null,
      shareLink: null,
      jobPosting: { id: 'jp1', title: 'Backend Senior' },
    });
    expect(issue).not.toHaveBeenCalled();
    expect(calls).toEqual(['create']);
  });

  it('alta con enlace: crear → emitir → asociar, con la etiqueta y el portal', async () => {
    const { useCase, issue, calls } = build();
    const result = await useCase.execute({ ...BASE, portal: 'Lever' });
    expect(calls).toEqual(['create', 'issue', 'update']);
    expect(issue).toHaveBeenCalledWith({
      profileId: 'cp1',
      label: 'Globex · Backend Senior',
      portal: 'lever',
    });
    expect(result.ok && result.value.application.shareLink?.code).toBe('abcdefghjk');
  });

  it.each([
    ['createShareLink sin perfil', { curatedProfileId: null }],
    ['perfil inexistente', { curatedProfileId: 'nope' }],
    ['vacante inexistente', { jobPostingId: 'nope' }],
    ['campos inválidos', { company: '   ' }],
  ])('%s: ValidationError sin ninguna escritura', async (_name, over) => {
    const { useCase, calls, issue } = build();
    const result = await useCase.execute({ ...BASE, ...over });
    expect(!result.ok && result.error.name).toBe('ValidationError');
    expect(calls).toEqual([]);
    expect(issue).not.toHaveBeenCalled();
  });

  it('clave existente: 200 con la misma postulación, sin crear ni emitir', async () => {
    const { useCase, issue, applications } = build();
    const first = await useCase.execute(BASE);
    const second = await useCase.execute({ ...BASE, company: 'Otra' });
    expect(second.ok && second.value.created).toBe(false);
    expect(second.ok && first.ok && second.value.application.id).toBe(
      first.ok && first.value.application.id,
    );
    expect(second.ok && second.value.application.company).toBe('Globex');
    expect(applications.create).toHaveBeenCalledTimes(1);
    expect(issue).toHaveBeenCalledTimes(1);
  });

  it('dos registros en paralelo con la misma clave: una fila y un enlace', async () => {
    const { useCase, issue, store } = build();
    const [a, b] = await Promise.all([useCase.execute(BASE), useCase.execute(BASE)]);
    expect(a.ok && a.value.created).toBe(true);
    expect(b.ok && b.value.created).toBe(false);
    expect(store.size).toBe(1);
    expect(issue).toHaveBeenCalledTimes(1);
  });

  it('carrera entre procesos: RegistrationKeyTakenError relee y devuelve created: false', async () => {
    const { useCase, applications, issue, store } = build();
    const winner = await useCase.execute({ ...BASE, createShareLink: false });
    expect(winner.ok).toBe(true);
    // Simula que la primera lectura no la vio (otro proceso la creó después).
    applications.findByRegistrationKey.mockResolvedValueOnce(null);
    const result = await useCase.execute({ ...BASE, createShareLink: true });
    expect(result.ok && result.value.created).toBe(false);
    expect(store.size).toBe(1);
    expect(issue).not.toHaveBeenCalled();
  });

  it('reanudación: clave existente sin enlace y con perfil emite y asocia', async () => {
    const { useCase, issue, calls } = build();
    await useCase.execute({ ...BASE, createShareLink: false });
    calls.length = 0;
    const result = await useCase.execute(BASE);
    expect(calls).toEqual(['issue', 'update']);
    expect(issue).toHaveBeenCalledTimes(1);
    expect(result.ok && result.value.created).toBe(false);
    expect(result.ok && result.value.application.shareLink).not.toBeNull();
  });

  it('el emisor falla: borra la postulación recién creada y devuelve su error', async () => {
    const error = new ConflictError('Enlace de seguimiento', 'no se pudo generar un código libre');
    const { useCase, calls, store } = build({ issue: () => Promise.resolve(fail(error)) });
    const result = await useCase.execute(BASE);
    expect(!result.ok && result.error).toBe(error);
    expect(calls).toEqual(['create', 'delete']);
    expect(store.size).toBe(0);
  });

  it('la reanudación que no puede emitir no borra una postulación ajena al intento', async () => {
    const error = new NotFoundError('Perfil curado', 'cp1');
    const built = build();
    await built.useCase.execute({ ...BASE, createShareLink: false });
    built.issue.mockResolvedValueOnce(fail(error));
    const result = await built.useCase.execute(BASE);
    expect(!result.ok && result.error).toBe(error);
    expect(built.store.size).toBe(1);
  });

  it('si la postulación desaparece antes de asociar: 404 y el enlace queda emitido', async () => {
    const { useCase, applications, issue } = build();
    applications.update.mockResolvedValueOnce(fail(new ApplicationNotFoundError('a1')));
    const result = await useCase.execute(BASE);
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
    expect(issue).toHaveBeenCalledTimes(1);
  });
});
