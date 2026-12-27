import { Controller, Get, Query, UseGuards, UsePipes } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';
import { APP_CONFIG, AppConfig } from '../../../../config/configuration';
import { adminValidationPipe } from '../../../../shared/infrastructure/http/admin-validation.pipe';
import { toHttpException } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { ErrorResponseDto } from '../../../../shared/infrastructure/http/error-response.dto';
import { VIEW_KINDS, ViewKind } from '../../domain/view-kind';
import { JwtAuthGuard } from '../../../auth/infrastructure/security/jwt-auth.guard';
import {
  AggregateProfileViewsUseCase,
  ProfileViewsOutput,
} from '../../application/use-cases/aggregate-profile-views.use-case';
import { parseRangeEnd, parseRangeStart } from '../../domain/services/range-boundaries';

export class ViewsRangeQueryDto {
  @ApiPropertyOptional({
    description: 'ISO 8601; default: hace 30 días. Una fecha sin hora empieza a su medianoche UTC',
    example: '2026-08-01',
  })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({
    description:
      'ISO 8601; default: ahora. El rango es cerrado: una fecha sin hora incluye ese día completo',
    example: '2026-09-07',
  })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({
    maxLength: 64,
    description:
      'Id del perfil curado: limita todo el agregado (también `byKind` y `previous`) a ese perfil. ' +
      'Un perfil archivado responde con sus visitas; un id que no existe, 404',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  profileId?: string;
}

class CountBySlug {
  @ApiProperty({ description: 'Id del perfil curado' }) profileId!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() views!: number;
}
class CountByLocale {
  @ApiProperty() locale!: string;
  @ApiProperty() views!: number;
}
class CountByReferrer {
  @ApiProperty({
    example: 'linkedin.com',
    description: 'Host del origen sin `www.`, o `directo` / `interno`',
  })
  referrer!: string;
  @ApiProperty() views!: number;
}
class CountByKind {
  @ApiProperty({ enum: VIEW_KINDS, enumName: 'ViewKind' }) kind!: ViewKind;
  @ApiProperty() views!: number;
}
class CountByShareLink {
  @ApiProperty() shareLinkId!: string;
  @ApiProperty({ example: 'k7m2q9xw4t' }) code!: string;
  @ApiProperty({ example: 'Acme — RR. HH.' }) label!: string;
  @ApiProperty({ example: 'tech-lead-dotnet', description: 'Slug vigente del perfil del enlace' })
  slug!: string;
  @ApiProperty({ nullable: true, type: String, example: 'linkedin' }) portal!: string | null;
  @ApiProperty({ description: 'El enlace está revocado: sigue contando sus visitas pasadas' })
  revoked!: boolean;
  @ApiProperty() views!: number;
}
class CountBySource {
  @ApiProperty({ example: 'indeed', description: 'Portal normalizado (`[a-z0-9-]`, hasta 32)' })
  source!: string;
  @ApiProperty() views!: number;
}
export class PreviousPeriodResponse {
  @ApiProperty({ example: '2026-10-25T00:00:00.000Z' }) from!: string;
  @ApiProperty({ example: '2026-11-23T23:59:59.999Z' }) to!: string;
  @ApiProperty({ description: 'Visitas de personas (`HUMAN`) del período anterior' })
  total!: number;
}
class CountByDay {
  @ApiProperty({ example: '2026-09-07' }) day!: string;
  @ApiProperty() views!: number;
}

export class ProfileViewsResponse implements ProfileViewsOutput {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty({ description: 'Solo visitas de personas (`HUMAN`) del rango' }) total!: number;
  @ApiProperty({ type: [CountBySlug], description: 'Solo visitas de personas (`HUMAN`)' })
  byProfile!: CountBySlug[];
  @ApiProperty({ type: [CountByLocale], description: 'Solo visitas de personas (`HUMAN`)' })
  byLocale!: CountByLocale[];
  @ApiProperty({ type: [CountByDay], description: 'Solo visitas de personas (`HUMAN`)' })
  byDay!: CountByDay[];
  @ApiProperty({
    type: [CountByReferrer],
    description:
      'Por origen, descendente. Solo visitas de personas (`HUMAN`): su suma es `total`; solo se agrega el host',
  })
  byReferrer!: CountByReferrer[];
  @ApiProperty({
    type: [CountByKind],
    description:
      'Todas las visitas del rango por tipo, con `HUMAN`, `OWNER` y `BOT` siempre presentes y en ese orden',
  })
  byKind!: CountByKind[];
  @ApiProperty({
    type: [CountByShareLink],
    description:
      'Visitas de personas (`HUMAN`) atribuidas a un enlace de seguimiento, descendente. Las visitas sin enlace no forman una fila: la suma es menor o igual que `total`',
  })
  byShareLink!: CountByShareLink[];
  @ApiProperty({
    type: [CountBySource],
    description:
      'Visitas de personas (`HUMAN`) con portal (el del enlace o `?src=`), descendente. Las visitas sin portal no forman una fila: la suma es menor o igual que `total`',
  })
  bySource!: CountBySource[];
  @ApiProperty({
    type: PreviousPeriodResponse,
    description:
      'Período inmediatamente anterior, de la misma longitud que el pedido y con el mismo filtro de perfil; solo el total de visitas de personas (`HUMAN`)',
  })
  previous!: PreviousPeriodResponse;
}

@ApiTags('admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@UseGuards(JwtAuthGuard)
@UsePipes(adminValidationPipe)
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(
    private readonly aggregate: AggregateProfileViewsUseCase,
    private readonly config: ConfigService,
  ) {}

  @Get('views')
  @ApiOperation({
    summary: 'Visitas de personas agregadas por perfil, idioma, día y origen, y conteo por tipo',
    description:
      'El rango `from`/`to` es cerrado: `to=hoy` incluye las visitas del día en curso. ' +
      'El origen se normaliza al host del `referrer` guardado; las visitas desde el propio sitio cuentan como `interno`. ' +
      '`total` y los desgloses cuentan solo las visitas de personas (`HUMAN`); `byKind` cuenta todas las del rango, también las propias (`OWNER`) y las de bots (`BOT`). ' +
      '`byShareLink` y `bySource` cuentan las visitas de personas atribuidas a un enlace de seguimiento o a un portal. ' +
      'Con `profileId`, todo el agregado se limita a ese perfil.',
  })
  @ApiOkResponse({ type: ProfileViewsResponse })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'El perfil de `profileId` no existe',
  })
  async views(@Query() query: ViewsRangeQueryDto): Promise<ProfileViewsOutput> {
    const result = await this.aggregate.execute({
      from: parseRangeStart(query.from),
      to: parseRangeEnd(query.to),
      profileId: query.profileId,
      siteUrl: this.config.getOrThrow<AppConfig>(APP_CONFIG).frontendUrl,
    });
    if (!result.ok) throw toHttpException(result.error);
    return result.value;
  }
}
