import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ReorderDto } from './reorder.dto';

/** Mismas opciones que `adminValidationPipe`: whitelist y rechazo de campos de más. */
function errors(body: unknown): number {
  const instance = plainToInstance(ReorderDto, body, { enableImplicitConversion: false });
  return validateSync(instance, { whitelist: true, forbidNonWhitelisted: true }).length;
}

describe('ReorderDto', () => {
  it('acepta un arreglo de ids', () => {
    expect(errors({ ids: ['a', 'b', 'c'] })).toBe(0);
  });

  it('acepta una lista vacía (la valida el caso de uso)', () => {
    expect(errors({ ids: [] })).toBe(0);
  });

  it('rechaza sin ids o con ids que no es un arreglo', () => {
    expect(errors({})).toBeGreaterThan(0);
    expect(errors({ ids: 'a' })).toBeGreaterThan(0);
  });

  it('rechaza elementos que no son string', () => {
    expect(errors({ ids: ['a', 1] })).toBeGreaterThan(0);
  });

  it('rechaza un string vacío', () => {
    expect(errors({ ids: ['a', ''] })).toBeGreaterThan(0);
  });

  it('rechaza ids de más de 64 caracteres', () => {
    expect(errors({ ids: ['x'.repeat(65)] })).toBeGreaterThan(0);
    expect(errors({ ids: ['x'.repeat(64)] })).toBe(0);
  });

  it('rechaza más de 200 elementos', () => {
    const ids = Array.from({ length: 201 }, (_, i) => `id-${i}`);
    expect(errors({ ids })).toBeGreaterThan(0);
    expect(errors({ ids: ids.slice(0, 200) })).toBe(0);
  });

  it('rechaza ids repetidos', () => {
    expect(errors({ ids: ['a', 'b', 'a'] })).toBeGreaterThan(0);
  });

  it('rechaza campos de más', () => {
    expect(errors({ ids: ['a'], order: 3 })).toBeGreaterThan(0);
  });
});
