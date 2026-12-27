import {
  portalFromSource,
  prefillFromJobPosting,
  prefillFromProfile,
} from './registration-prefill';

const POSTING = {
  company: 'Globex',
  title: 'Backend Senior',
  applyUrl: 'https://jobs.lever.co/globex/1/apply',
  sourceUrl: 'https://jobs.lever.co/globex/1',
  source: 'LEVER' as const,
};

describe('portalFromSource', () => {
  it.each([
    ['GREENHOUSE', 'greenhouse'],
    ['LEVER', 'lever'],
    ['ASHBY', 'ashby'],
    ['JSON_LD', ''],
    ['PASTED', ''],
  ] as const)('%s → «%s»', (source, portal) => {
    expect(portalFromSource(source)).toBe(portal);
  });
});

describe('prefillFromJobPosting', () => {
  it('usa empresa, título, applyUrl y el portal de la fuente', () => {
    expect(prefillFromJobPosting(POSTING)).toEqual({
      company: 'Globex',
      role: 'Backend Senior',
      jobUrl: 'https://jobs.lever.co/globex/1/apply',
      portal: 'lever',
    });
  });

  it('applyUrl antes que sourceUrl, y sourceUrl si no hay applyUrl', () => {
    expect(prefillFromJobPosting({ ...POSTING, applyUrl: null }).jobUrl).toBe(
      'https://jobs.lever.co/globex/1',
    );
    expect(prefillFromJobPosting({ ...POSTING, applyUrl: null, sourceUrl: null }).jobUrl).toBe('');
  });

  it('sin empresa deja el campo vacío', () => {
    expect(prefillFromJobPosting({ ...POSTING, company: null }).company).toBe('');
  });
});

describe('prefillFromProfile', () => {
  const profiles = [{ id: 'cp1' }, { id: 'cp2' }];

  it('devuelve el id si el perfil figura en la lista', () => {
    expect(prefillFromProfile('cp2', profiles)).toBe('cp2');
  });

  it('perfil inexistente o sin parámetro: sin perfil', () => {
    expect(prefillFromProfile('nope', profiles)).toBe('');
    expect(prefillFromProfile(null, profiles)).toBe('');
  });
});
