import { Clock } from '../../../../shared/domain/clock';
import { NotFoundError } from '../../../../shared/domain/errors';
import { fail, ok } from '../../../../shared/domain/result';
import { ExportedResumeDocument } from '../../../curated-profile/application/ports/curated-profile-resume-exporter';
import { ApplicationNotFoundError } from '../../domain/errors/application-not-found.error';
import { SentSnapshotNotFoundError } from '../../domain/errors/sent-snapshot-not-found.error';
import { ApplicationReferenceReader } from '../../domain/repositories/application-reference.reader';
import {
  ApplicationRepository,
  StoredSentSnapshot,
} from '../../domain/repositories/application.repository';
import { GetSentSnapshotUseCase } from './get-sent-snapshot.use-case';

const NOW = new Date('2026-12-24T12:00:00Z');
const TAKEN = new Date('2026-12-01T09:00:00Z');
const clock: Clock = { now: () => NOW };

function doc(label: string): ExportedResumeDocument {
  return {
    $schema: 'x',
    basics: { name: 'Ada', label },
    meta: { canonical: 'https://sitio.example/p', version: 'v1.0.0' },
  };
}

const ENVELOPE = {
  v: 1,
  locale: 'en',
  curatedProfileId: 'cp1',
  slug: 'ejemplo-backend',
  document: doc('Backend engineer'),
};

function stored(over: Partial<StoredSentSnapshot> = {}): StoredSentSnapshot {
  return {
    curatedProfileId: 'cp1',
    sentSnapshot: ENVELOPE,
    takenAt: TAKEN,
    purgedAt: null,
    ...over,
  };
}

function build(found: StoredSentSnapshot | null, currentLabel: string | null = 'Backend engineer') {
  const applications = { findSentSnapshot: jest.fn().mockResolvedValue(found) };
  const references = {
    findProfile: jest.fn((id: string) => Promise.resolve({ id, slug: `slug-${id}` })),
  };
  const resumes = {
    exportById: jest
      .fn()
      .mockResolvedValue(
        currentLabel === null
          ? fail(new NotFoundError('Perfil curado', 'cp1'))
          : ok({ slug: 'ejemplo-backend', document: doc(currentLabel) }),
      ),
  };
  const useCase = new GetSentSnapshotUseCase(
    applications as unknown as ApplicationRepository,
    references as unknown as ApplicationReferenceReader,
    resumes,
    clock,
  );
  return { useCase, applications, references, resumes };
}

describe('GetSentSnapshotUseCase (D6, D7)', () => {
  it('sin cambios: unchanged y compara en el idioma y con el perfil del sobre', async () => {
    const t = build(stored());
    const result = await t.useCase.execute({ id: 'a1' });
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'en' });
    expect(result.ok && result.value).toMatchObject({
      takenAt: TAKEN.toISOString(),
      locale: 'en',
      sentSlug: 'ejemplo-backend',
      profile: { id: 'cp1', slug: 'slug-cp1' },
      profileGone: false,
      diff: { unchanged: true, sections: [], comparedAt: NOW.toISOString() },
    });
  });

  it('con el encabezado cambiado, lo lista', async () => {
    const t = build(stored(), 'Tech lead');
    const result = await t.useCase.execute({ id: 'a1' });
    expect(result.ok && result.value.diff?.sections[0]).toEqual({
      section: 'basics',
      added: [],
      removed: [],
      changed: [{ item: 'basics', fields: ['label'] }],
    });
  });

  it('compara con el perfil enviado aunque la postulación apunte a otro', async () => {
    const t = build(stored({ curatedProfileId: 'cp2' }));
    const result = await t.useCase.execute({ id: 'a1' });
    expect(t.resumes.exportById).toHaveBeenCalledWith({ profileId: 'cp1', locale: 'en' });
    expect(result.ok && result.value.profile).toEqual({ id: 'cp2', slug: 'slug-cp2' });
    expect(result.ok && result.value.sentSlug).toBe('ejemplo-backend');
  });

  it('con el perfil borrado: diff nulo, profileGone y el mismo documento', async () => {
    const t = build(stored({ curatedProfileId: null }), null);
    const result = await t.useCase.execute({ id: 'a1' });
    expect(result.ok && result.value).toMatchObject({
      diff: null,
      profileGone: true,
      profile: null,
      document: ENVELOPE.document,
    });
  });

  it('postulación inexistente → ApplicationNotFoundError', async () => {
    const result = await build(null).useCase.execute({ id: 'x' });
    expect(!result.ok && result.error).toBeInstanceOf(ApplicationNotFoundError);
  });

  it('sin versión, purgada o con un sobre inválido → SentSnapshotNotFoundError distinguible', async () => {
    const none = await build(stored({ takenAt: null, sentSnapshot: null })).useCase.execute({
      id: 'a1',
    });
    const purged = await build(
      stored({ sentSnapshot: null, purgedAt: new Date() }),
    ).useCase.execute({ id: 'a1' });
    const broken = await build(stored({ sentSnapshot: { v: 9 } })).useCase.execute({ id: 'a1' });
    for (const result of [none, purged, broken]) {
      expect(!result.ok && result.error).toBeInstanceOf(SentSnapshotNotFoundError);
    }
    expect(!none.ok && none.error.message).toMatch(/no tiene versión enviada/);
    expect(!purged.ok && purged.error.message).toMatch(/se purgó/);
  });
});
