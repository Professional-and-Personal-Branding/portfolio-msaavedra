import { ConflictError, NotFoundError, ValidationError } from '../../../../shared/domain/errors';
import { fail, ok } from '../../../../shared/domain/result';
import { CuratedProfileNotFoundError } from '../../domain/errors/curated-profile-not-found.error';
import { ShareLinkOutput } from '../../application/dto/share-link.output';
import { CreateShareLinkUseCase } from '../../application/use-cases/admin/share-links.use-cases';
import { UseCaseShareLinkIssuer } from './use-case-share-link-issuer';

const LINK = { id: 'sl1', code: 'abcdefghjk', label: 'x' } as unknown as ShareLinkOutput;

function build(result: Awaited<ReturnType<CreateShareLinkUseCase['execute']>>) {
  const execute = jest.fn().mockResolvedValue(result);
  const issuer = new UseCaseShareLinkIssuer({ execute } as unknown as CreateShareLinkUseCase);
  return { issuer, execute };
}

describe('UseCaseShareLinkIssuer', () => {
  it('éxito: devuelve solo id y código', async () => {
    const { issuer, execute } = build(ok(LINK));
    const result = await issuer.issue({ profileId: 'cp1', label: 'Globex · Dev', portal: 'lever' });
    expect(result).toEqual(ok({ id: 'sl1', code: 'abcdefghjk' }));
    expect(execute).toHaveBeenCalledWith({
      profileId: 'cp1',
      label: 'Globex · Dev',
      portal: 'lever',
    });
  });

  it('perfil inexistente: NotFoundError', async () => {
    const { issuer } = build(fail(new CuratedProfileNotFoundError('nope')));
    const result = await issuer.issue({ profileId: 'nope', label: 'x', portal: null });
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
  });

  it('etiqueta de 81 caracteres: ValidationError', async () => {
    const { issuer } = build(
      fail(new ValidationError('La etiqueta debe tener de 1 a 80', ['label'])),
    );
    const result = await issuer.issue({ profileId: 'cp1', label: 'x'.repeat(81), portal: null });
    expect(!result.ok && result.error).toBeInstanceOf(ValidationError);
  });

  it('sin código libre: ConflictError', async () => {
    const { issuer } = build(fail(new ConflictError('Enlace de seguimiento', 'sin código libre')));
    const result = await issuer.issue({ profileId: 'cp1', label: 'x', portal: null });
    expect(!result.ok && result.error).toBeInstanceOf(ConflictError);
  });
});
