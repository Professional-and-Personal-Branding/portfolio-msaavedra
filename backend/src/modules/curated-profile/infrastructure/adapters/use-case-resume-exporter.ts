import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_CONFIG, AppConfig } from '../../../../config/configuration';
import { NotFoundError } from '../../../../shared/domain/errors';
import { Locale } from '../../../../shared/domain/i18n';
import { fail, ok, Result } from '../../../../shared/domain/result';
import {
  CuratedProfileResumeExporter,
  ExportedProfileResume,
} from '../../application/ports/curated-profile-resume-exporter';
import { ExportCuratedProfileResumeForAdminUseCase } from '../../application/use-cases/export-curated-profile-resume.use-case';

/** Adaptador del puerto sobre `ExportCuratedProfileResumeForAdminUseCase`: misma resolución del panel, sin visitas. */
@Injectable()
export class UseCaseResumeExporter implements CuratedProfileResumeExporter {
  constructor(
    private readonly exportResume: ExportCuratedProfileResumeForAdminUseCase,
    private readonly config: ConfigService,
  ) {}

  async exportById(input: {
    profileId: string;
    locale: Locale;
  }): Promise<Result<ExportedProfileResume, NotFoundError>> {
    const { frontendUrl } = this.config.getOrThrow<AppConfig>(APP_CONFIG);
    const result = await this.exportResume.execute({
      id: input.profileId,
      locale: input.locale,
      baseUrl: frontendUrl,
    });
    if (!result.ok) return fail(result.error);
    return ok({ slug: result.value.slug, document: result.value.document });
  }
}
