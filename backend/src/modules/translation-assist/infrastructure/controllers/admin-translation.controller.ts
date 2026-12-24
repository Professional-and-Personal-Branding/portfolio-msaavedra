import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Post,
  Query,
  Res,
  ServiceUnavailableException,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { adminValidationPipe } from '../../../../shared/infrastructure/http/admin-validation.pipe';
import { toHttpException } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { ErrorResponseDto } from '../../../../shared/infrastructure/http/error-response.dto';
import { AiBusyError } from '../../../ai/domain/errors/ai.errors';
import { JwtAuthGuard } from '../../../auth/infrastructure/security/jwt-auth.guard';
import {
  TranslationEstimateOutput,
  TranslationProposalOutput,
} from '../../application/translation-assist.output';
import { EstimateTranslationProposalUseCase } from '../../application/use-cases/estimate-translation-proposal.use-case';
import { ProposeTranslationsUseCase } from '../../application/use-cases/propose-translations.use-case';
import {
  TranslationEstimateResponse,
  TranslationProposalResponse,
} from './docs/translation.response';
import { TranslationEstimateQuery, TranslationProposalRequest } from './dto/translation.dto';
import { parseItemsQuery } from './parse-items-query';

/** Límites propios (D10), además del global: la estimación cuenta tokens (gratis) y la propuesta gasta. */
export const TRANSLATION_ESTIMATE_RATE_LIMIT = { limit: 20, ttl: 60_000 } as const;
export const TRANSLATION_PROPOSAL_RATE_LIMIT = { limit: 5, ttl: 60_000 } as const;

/**
 * Traducción asistida del panel (`add-ai-translation-assist`, D10). Todo bajo `/api/admin/` y con
 * `Cache-Control: no-store`. Las dos rutas leen lo guardado y proponen: ninguna escribe contenido.
 */
@ApiTags('admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Sin sesión de administrador' })
@UseGuards(JwtAuthGuard)
@UsePipes(adminValidationPipe)
@Controller('admin/translations')
export class AdminTranslationController {
  constructor(
    private readonly estimateProposal: EstimateTranslationProposalUseCase,
    private readonly proposeTranslations: ProposeTranslationsUseCase,
  ) {}

  @Get('estimate')
  @Throttle({ default: TRANSLATION_ESTIMATE_RATE_LIMIT })
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Estimar el costo de proponer traducciones al inglés',
    description:
      'Devuelve los ítems que siguen sin inglés, los omitidos con su motivo, las muestras en caché y el peor ' +
      'caso en USD (suma de las reservas de las muestras sin caché) contra lo que queda del tope del mes. ' +
      'No reserva, no crea corridas ni llama a `messages`: solo cuenta tokens. Límite: 20 por minuto.',
  })
  @ApiOkResponse({ type: TranslationEstimateResponse })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Idioma distinto de `en`, ítems mal formados, fuera del catálogo o más de 25',
  })
  @ApiUnprocessableEntityResponse({
    type: ErrorResponseDto,
    description:
      'La IA está apagada, se alcanzó el tope, no hay nada para proponer o un texto contiene un dato que no puede salir',
  })
  @ApiResponse({
    status: 503,
    type: ErrorResponseDto,
    description: 'Hay demasiadas consultas de IA en curso',
  })
  @ApiTooManyRequestsResponse({ type: ErrorResponseDto, description: 'Más de 20 por minuto' })
  async estimate(
    @Query() query: TranslationEstimateQuery,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TranslationEstimateOutput> {
    const items = parseItemsQuery(query.items);
    if (!items) {
      throw new BadRequestException(
        'items debe ser una lista de entidad:id:campo separados por coma',
      );
    }
    const controller = this.abortOnClose(res);
    const result = await this.estimateProposal.execute({
      targetLocale: query.targetLocale,
      items,
      signal: controller.signal,
    });
    if (!result.ok) throw this.toException(result.error, res);
    return result.value;
  }

  @Post('proposals')
  @Throttle({ default: TRANSLATION_PROPOSAL_RATE_LIMIT })
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Proponer el inglés de los campos que faltan',
    description:
      'Lee lo guardado y corre la tarea `translation.propose-en` dos veces (muestras 1 y 2, cada una con su ' +
      'reserva del peor caso). Por ítem, un juez determinístico (cifras, términos y largo) elige la ganadora ' +
      'o marca un empate. No escribe contenido: aplicar es una acción del owner por los `PATCH` y el `PUT` ' +
      'existentes. Con `regenerate` ignora la caché. Límite: 5 por minuto.',
  })
  @ApiCreatedResponse({ type: TranslationProposalResponse })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Idioma distinto de `en`, campo fuera del catálogo o fuera de 1 a 25 ítems',
  })
  @ApiUnprocessableEntityResponse({
    type: ErrorResponseDto,
    description:
      'La IA está apagada, se alcanzó el tope o el spend limit, no hay nada para proponer o un texto contiene un dato que no puede salir',
  })
  @ApiResponse({
    status: 503,
    type: ErrorResponseDto,
    description: 'Hay demasiadas consultas de IA en curso; trae `retry-after`',
  })
  @ApiTooManyRequestsResponse({ type: ErrorResponseDto, description: 'Más de 5 por minuto' })
  async propose(
    @Body() body: TranslationProposalRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TranslationProposalOutput> {
    const controller = this.abortOnClose(res);
    const result = await this.proposeTranslations.execute({
      targetLocale: body.targetLocale,
      items: body.items,
      ...(body.regenerate === undefined ? {} : { regenerate: body.regenerate }),
      signal: controller.signal,
    });
    if (!result.ok) throw this.toException(result.error, res);
    return result.value;
  }

  /** Si el owner cierra la pestaña antes de que termine, se aborta la llamada. */
  private abortOnClose(res: Response): AbortController {
    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) controller.abort();
    });
    return controller;
  }

  private toException(error: Parameters<typeof toHttpException>[0], res: Response): Error {
    if (error instanceof AiBusyError) {
      res.setHeader('Retry-After', String(error.retryAfterSeconds));
      return new ServiceUnavailableException(error.message);
    }
    return toHttpException(error);
  }
}
