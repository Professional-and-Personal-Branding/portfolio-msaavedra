import { Controller, Get, Header, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Locale } from '../../../../shared/domain/i18n';
import { toHttpException } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { ErrorResponseDto } from '../../../../shared/infrastructure/http/error-response.dto';
import { LocaleQueryDto } from '../../../../shared/infrastructure/http/locale-query.dto';
import { RequestLocale } from '../../../../shared/infrastructure/http/request-locale.decorator';
import { JwtAuthGuard } from '../../../auth/infrastructure/security/jwt-auth.guard';
import {
  CuratedProfileHealthOutput,
  CuratedProfileHealthSummaryOutput,
} from '../../application/curated-profile-health.output';
import { GetCuratedProfileHealthUseCase } from '../../application/use-cases/get-curated-profile-health.use-case';
import { ListCuratedProfileHealthUseCase } from '../../application/use-cases/list-curated-profile-health.use-case';
import {
  CuratedProfileHealthResponse,
  CuratedProfileHealthSummaryResponse,
} from './docs/curated-profile-health.response';

/**
 * Salud de los perfiles curados «Antes de publicar» (`add-curated-profile-health`, D7). Vive bajo
 * `admin/consistency` y no bajo `admin/curated-profiles`: la salud es la revisión de consistencia
 * mirada desde un perfil, y `GET admin/curated-profiles/health` chocaría con `:id`. Son lecturas:
 * no hay estado ni efectos. `no-store` para que el resultado refleje la última edición.
 */
@ApiTags('admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Sin sesión de administrador' })
@UseGuards(JwtAuthGuard)
@Controller('admin/consistency/curated-profiles')
export class AdminCuratedProfileHealthController {
  constructor(
    private readonly listHealth: ListCuratedProfileHealthUseCase,
    private readonly getHealth: GetCuratedProfileHealthUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Salud de todos los perfiles curados',
    description:
      'Nivel (`ok`, `warning`, `error` o `archived`) y conteos por severidad de cada perfil, archivados incluidos, ' +
      'en el orden de `GET /api/admin/curated-profiles`. Una cantidad fija de consultas, sin escrituras.',
  })
  @ApiOkResponse({ type: [CuratedProfileHealthSummaryResponse] })
  async list(
    @Query() _query: LocaleQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<CuratedProfileHealthSummaryOutput[]> {
    return (await this.listHealth.execute({ locale })).value;
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Salud de un perfil curado «Antes de publicar»',
    description:
      'Los hallazgos de la revisión que tocan lo que el perfil muestra, más los chequeos de secciones ' +
      '(`section.single-item`, `section.empty`), los faltantes de traducción por idioma, los enlaces activos y ' +
      'las visitas humanas de 30 días calendario UTC. Refleja lo guardado; no bloquea nada.',
  })
  @ApiOkResponse({ type: CuratedProfileHealthResponse })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async get(
    @Param('id') id: string,
    @Query() _query: LocaleQueryDto,
    @RequestLocale() locale: Locale,
  ): Promise<CuratedProfileHealthOutput> {
    const result = await this.getHealth.execute({ id, locale });
    if (!result.ok) throw toHttpException(result.error);
    return result.value;
  }
}
