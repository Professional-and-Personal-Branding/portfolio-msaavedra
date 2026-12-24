import { CvActivityProfileSnapshot, CvActivitySnapshot } from '../cv-activity';
import { noRecentViewsRule } from './no-recent-views.rule';

const NOW = new Date('2026-12-24T12:00:00Z');
const DAY_MS = 86_400_000;

const cold: CvActivityProfileSnapshot = {
  id: 'cp-1',
  visibility: 'PUBLIC',
  listed: true,
  archived: false,
  isHome: false,
  createdAt: new Date(NOW.getTime() - 40 * DAY_MS),
  humanViewsInWindow: 0,
};
const run = (changes: Partial<CvActivityProfileSnapshot>) =>
  noRecentViewsRule({ now: NOW, curatedProfiles: [{ ...cold, ...changes }] });

describe('noRecentViewsRule (D9)', () => {
  it('Perfil frío: emite la sugerencia con days en params', () => {
    expect(run({})).toEqual([
      {
        code: 'curated.no-recent-views',
        severity: 'info',
        entityType: 'curatedProfile',
        entityId: 'cp-1',
        field: null,
        params: { days: 30 },
      },
    ]);
  });

  it('Una visita humana reciente: no emite', () => {
    expect(run({ humanViewsInWindow: 1 })).toEqual([]);
  });

  describe('Excluidos', () => {
    it.each([
      ['archivado', { archived: true }],
      ['PRIVATE', { visibility: 'PRIVATE' as const }],
      ['PROTECTED', { visibility: 'PROTECTED' as const }],
      ['no listado', { listed: false }],
      ['la home', { isHome: true }],
    ])('%s', (_name, changes) => {
      expect(run(changes)).toEqual([]);
    });
  });

  it('sin createdAt no emite', () => {
    expect(run({ createdAt: null })).toEqual([]);
  });

  it('bordes de 30 días: justo 30 emite; un milisegundo menos, no', () => {
    expect(run({ createdAt: new Date(NOW.getTime() - 30 * DAY_MS) })).toHaveLength(1);
    expect(run({ createdAt: new Date(NOW.getTime() - 30 * DAY_MS + 1) })).toEqual([]);
  });

  it('no muta la instantánea y solo marca los perfiles fríos', () => {
    const activity: CvActivitySnapshot = {
      now: NOW,
      curatedProfiles: [cold, { ...cold, id: 'cp-2', humanViewsInWindow: 3 }],
    };
    const before = JSON.stringify(activity);
    expect(noRecentViewsRule(activity).map((i) => i.entityId)).toEqual(['cp-1']);
    expect(JSON.stringify(activity)).toBe(before);
  });
});
