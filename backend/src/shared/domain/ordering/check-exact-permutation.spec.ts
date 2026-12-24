import { checkExactPermutation } from './check-exact-permutation';

describe('checkExactPermutation', () => {
  it('acepta una permutación válida', () => {
    expect(checkExactPermutation(['a', 'b', 'c'], ['c', 'a', 'b']).ok).toBe(true);
  });

  it('acepta el mismo orden', () => {
    expect(checkExactPermutation(['a', 'b'], ['a', 'b']).ok).toBe(true);
  });

  it('acepta vacío contra vacío', () => {
    expect(checkExactPermutation([], []).ok).toBe(true);
  });

  it('rechaza vacío contra uno', () => {
    const r = checkExactPermutation(['a'], []);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatchObject({ missing: 1, unknown: 0, duplicated: 0 });
  });

  it('rechaza cuando falta uno', () => {
    const r = checkExactPermutation(['a', 'b', 'c'], ['a', 'b']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatchObject({ missing: 1, unknown: 0, duplicated: 0 });
  });

  it('rechaza cuando sobra uno', () => {
    const r = checkExactPermutation(['a', 'b'], ['a', 'b', 'x']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatchObject({ missing: 0, unknown: 1, duplicated: 0 });
  });

  it('rechaza un id repetido', () => {
    const r = checkExactPermutation(['a', 'b'], ['a', 'a', 'b']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatchObject({ missing: 0, unknown: 0, duplicated: 1 });
  });

  it('rechaza un repetido que reemplaza a otro (mismo largo)', () => {
    const r = checkExactPermutation(['a', 'b'], ['a', 'a']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatchObject({ missing: 1, unknown: 0, duplicated: 1 });
  });

  it('el mensaje cuenta sin listar ids', () => {
    const r = checkExactPermutation(['secreto-1', 'secreto-2'], ['secreto-1', 'otro']);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('REORDER_MISMATCH');
      expect(r.error.message).not.toContain('secreto');
      expect(r.error.message).not.toContain('otro');
    }
  });
});
