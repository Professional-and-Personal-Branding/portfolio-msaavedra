import { ExportedResumeDocument } from '../../../curated-profile/application/ports/curated-profile-resume-exporter';
import { buildSentSnapshotEnvelope, parseSentSnapshotEnvelope } from './sent-snapshot-envelope';

const DOCUMENT = {
  $schema: 'x',
  basics: { name: 'Ana' },
  meta: { canonical: 'https://sitio.example/p', version: 'v1.0.0' },
} as ExportedResumeDocument;

describe('buildSentSnapshotEnvelope (D12)', () => {
  it('tiene exactamente las cinco claves de la lista blanca', () => {
    const envelope = buildSentSnapshotEnvelope({
      locale: 'en',
      curatedProfileId: 'cp1',
      slug: 'ejemplo-backend',
      document: DOCUMENT,
    });
    expect(Object.keys(envelope)).toEqual(['v', 'locale', 'curatedProfileId', 'slug', 'document']);
    expect(envelope.v).toBe(1);
  });
});

describe('parseSentSnapshotEnvelope', () => {
  const valid = { v: 1, locale: 'es', curatedProfileId: 'cp1', slug: 's', document: DOCUMENT };

  it('lee un sobre válido', () => {
    expect(parseSentSnapshotEnvelope(valid)).toEqual(valid);
  });

  it('un sobre de otra versión es ausente', () => {
    expect(parseSentSnapshotEnvelope({ ...valid, v: 2 })).toBeNull();
  });

  it('sin documento, con un idioma raro o sin id es ausente', () => {
    expect(parseSentSnapshotEnvelope({ ...valid, document: undefined })).toBeNull();
    expect(parseSentSnapshotEnvelope({ ...valid, locale: 'pt' })).toBeNull();
    expect(parseSentSnapshotEnvelope({ ...valid, curatedProfileId: 5 })).toBeNull();
    expect(parseSentSnapshotEnvelope({ ...valid, document: { basics: {} } })).toBeNull();
  });

  it('null, un texto o una lista son ausentes', () => {
    expect(parseSentSnapshotEnvelope(null)).toBeNull();
    expect(parseSentSnapshotEnvelope('x')).toBeNull();
    expect(parseSentSnapshotEnvelope([])).toBeNull();
  });
});
