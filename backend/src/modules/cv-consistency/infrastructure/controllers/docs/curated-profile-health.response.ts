import { ApiProperty } from '@nestjs/swagger';
import {
  CuratedProfileHealthCheckOutput,
  CuratedProfileHealthOutput,
  CuratedProfileHealthSummaryOutput,
} from '../../../application/curated-profile-health.output';
import {
  CV_ENTITY_TYPES,
  CV_SEVERITIES,
  CvEntityType,
  CvIssueParams,
  CvSeverity,
} from '../../../domain/cv-issue';
import {
  CURATED_HEALTH_CHECK_CODES,
  CURATED_HEALTH_LEVELS,
  CuratedHealthCheckCode,
  CuratedHealthLevel,
} from '../../../domain/health/curated-health';
import { CvSeveritySummaryResponse } from './cv-consistency.response';

export class CuratedProfileHealthCheckResponse implements CuratedProfileHealthCheckOutput {
  @ApiProperty({
    enum: CURATED_HEALTH_CHECK_CODES,
    enumName: 'CuratedProfileHealthCheckCode',
    description:
      'Los códigos de Revisión más `section.single-item` y `section.empty`, que solo existen acá',
    example: 'curated.unmatched-filter-tag',
  })
  code!: CuratedHealthCheckCode;
  @ApiProperty({ enum: CV_SEVERITIES, enumName: 'CvSeverity' }) severity!: CvSeverity;
  @ApiProperty({ enum: CV_ENTITY_TYPES, enumName: 'CvEntityType' }) entityType!: CvEntityType;
  @ApiProperty({ description: 'Id exacto del ítem' }) entityId!: string;
  @ApiProperty({ example: 'ejemplo-dirigido', description: 'Nombre legible del ítem' })
  entityLabel!: string;
  @ApiProperty({ nullable: true, type: String, example: 'filterTags' }) field!: string | null;
  @ApiProperty({ description: 'Resuelto en el idioma pedido' }) message!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: { oneOf: [{ type: 'string' }, { type: 'number' }] },
    example: { tag: 'cobol' },
  })
  params!: CvIssueParams;
}

export class CuratedProfileHealthSummaryResponse implements CuratedProfileHealthSummaryOutput {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'ejemplo-dirigido' }) slug!: string;
  @ApiProperty({
    enum: CURATED_HEALTH_LEVELS,
    enumName: 'CuratedProfileHealthLevel',
    description:
      '`error`/`warning`: el peor hallazgo que no sea una sugerencia; `ok`: solo sugerencias o nada; `archived`: no resuelve y no se revisa',
  })
  level!: CuratedHealthLevel;
  @ApiProperty({ type: CvSeveritySummaryResponse }) summary!: CvSeveritySummaryResponse;
}

export class CuratedProfileHealthTranslationsResponse {
  @ApiProperty({ description: 'Textos que faltan en español' }) es!: number;
  @ApiProperty({ description: 'Textos que faltan en inglés' }) en!: number;
}

export class CuratedProfileHealthResponse
  extends CuratedProfileHealthSummaryResponse
  implements CuratedProfileHealthOutput
{
  @ApiProperty({ example: '2026-12', description: 'Mes de referencia (UTC)' }) asOf!: string;
  @ApiProperty({
    type: [CuratedProfileHealthCheckResponse],
    description: 'En el orden de Revisión: severidad, tipo de entidad, etiqueta y código',
  })
  checks!: CuratedProfileHealthCheckResponse[];
  @ApiProperty({
    type: CuratedProfileHealthTranslationsResponse,
    description: 'Los `i18n.missing-translation` de `checks`, por idioma',
  })
  translations!: CuratedProfileHealthTranslationsResponse;
  @ApiProperty({ description: 'Enlaces de seguimiento no revocados' }) activeShareLinks!: number;
  @ApiProperty({
    description:
      'Visitas humanas en 30 días calendario UTC con hoy incluido (la ventana del Dashboard)',
  })
  humanViews30d!: number;
}
