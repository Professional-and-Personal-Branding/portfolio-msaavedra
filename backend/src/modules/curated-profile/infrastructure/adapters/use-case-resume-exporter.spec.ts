import { ConfigService } from '@nestjs/config';
import { NotFoundError } from '../../../../shared/domain/errors';
import { fail, ok } from '../../../../shared/domain/result';
import { JsonResumeOutput } from '../../application/dto/json-resume.output';
import { ExportCuratedProfileResumeForAdminUseCase } from '../../application/use-cases/export-curated-profile-resume.use-case';
import { CuratedProfileNotFoundError } from '../../domain/errors/curated-profile-not-found.error';
import { UseCaseResumeExporter } from './use-case-resume-exporter';

const DOCUMENT = { basics: { name: 'Ana' } } as unknown as JsonResumeOutput;

function build(result: Awaited<ReturnType<ExportCuratedProfileResumeForAdminUseCase['execute']>>) {
  const execute = jest.fn().mockResolvedValue(result);
  const config = { getOrThrow: () => ({ frontendUrl: 'https://sitio.example' }) };
  const exporter = new UseCaseResumeExporter(
    { execute } as unknown as ExportCuratedProfileResumeForAdminUseCase,
    config as unknown as ConfigService,
  );
  return { exporter, execute };
}

describe('UseCaseResumeExporter', () => {
  it('éxito: devuelve slug y documento, con el origen del sitio', async () => {
    const { exporter, execute } = build(
      ok({ document: DOCUMENT, slug: 'ejemplo-backend', visibility: 'PRIVATE' }),
    );
    const result = await exporter.exportById({ profileId: 'cp1', locale: 'en' });
    expect(result).toEqual(ok({ slug: 'ejemplo-backend', document: DOCUMENT }));
    expect(execute).toHaveBeenCalledWith({
      id: 'cp1',
      locale: 'en',
      baseUrl: 'https://sitio.example',
    });
  });

  it('perfil inexistente: NotFoundError', async () => {
    const { exporter } = build(fail(new CuratedProfileNotFoundError('nope')));
    const result = await exporter.exportById({ profileId: 'nope', locale: 'es' });
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
  });
});
