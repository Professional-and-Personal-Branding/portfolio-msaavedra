import { findFreeSlug, MAX_DUPLICATE_SUFFIX } from './find-free-slug';

function repoWith(taken: string[]) {
  return { existsBySlug: jest.fn((slug: string) => Promise.resolve(taken.includes(slug))) };
}

describe('findFreeSlug (D7)', () => {
  it('con includeBase, devuelve la base si está libre', async () => {
    const repo = repoWith([]);
    expect(await findFreeSlug(repo, 'tech-lead', { includeBase: true })).toBe('tech-lead');
    expect(repo.existsBySlug).toHaveBeenCalledTimes(1);
  });

  it('con la base ocupada, o un alias que la ocupa, prueba -2, -3…', async () => {
    const repo = repoWith(['tech-lead', 'tech-lead-2']);
    expect(await findFreeSlug(repo, 'tech-lead', { includeBase: true })).toBe('tech-lead-3');
  });

  it('sin includeBase, ni siquiera mira la base', async () => {
    const repo = repoWith([]);
    expect(await findFreeSlug(repo, 'tech-lead', { includeBase: false })).toBe('tech-lead-2');
    expect(repo.existsBySlug).not.toHaveBeenCalledWith('tech-lead');
  });

  it(`sin sufijo libre hasta -${MAX_DUPLICATE_SUFFIX} devuelve null sin iterar más`, async () => {
    const taken = [
      'x',
      ...Array.from({ length: MAX_DUPLICATE_SUFFIX - 1 }, (_, i) => `x-${i + 2}`),
    ];
    const repo = repoWith(taken);
    expect(await findFreeSlug(repo, 'x', { includeBase: true })).toBeNull();
    expect(repo.existsBySlug).toHaveBeenCalledTimes(MAX_DUPLICATE_SUFFIX);
  });
});
