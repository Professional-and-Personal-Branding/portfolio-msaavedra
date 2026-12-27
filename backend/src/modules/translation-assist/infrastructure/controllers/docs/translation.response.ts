import { ApiProperty } from '@nestjs/swagger';
import {
  TranslationCandidate,
  TranslationEstimateOutput,
  TranslationItemRef,
  TranslationProposalItem,
  TranslationProposalOutput,
  TranslationSampleRun,
  TranslationSkippedItem,
  SKIP_REASONS,
  TARGET_LOCALES,
  TranslationSkipReason,
  TranslationTargetLocale,
} from '../../../application/translation-assist.output';
import { TRANSLATION_OUTCOMES, TranslationOutcome } from '../../../domain/select-translation';
import {
  TRANSLATABLE_ENTITIES,
  TranslatableEntity,
  TranslatableKind,
} from '../../../domain/translatable-fields';
import { TranslationCheck, TranslationChecks } from '../../../domain/translation-judge';

const STRING_OR_LIST = {
  oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
};

export class TranslationItemRefResponse implements TranslationItemRef {
  @ApiProperty({ enum: TRANSLATABLE_ENTITIES, enumName: 'TranslatableEntity' })
  entity!: TranslatableEntity;
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'summary' }) field!: string;
  @ApiProperty({
    enum: ['text', 'list'],
    description: '`list` solo para los logros (`highlights`)',
  })
  kind!: TranslatableKind;
  @ApiProperty({ example: 'Experiencias · Resumen' }) label!: string;
  @ApiProperty({ example: 'Cobalto Ejemplo — Tech Lead Backend' }) name!: string;
}

export class TranslationSkippedItemResponse implements TranslationSkippedItem {
  @ApiProperty({ enum: TRANSLATABLE_ENTITIES, enumName: 'TranslatableEntity' })
  entity!: TranslatableEntity;
  @ApiProperty() id!: string;
  @ApiProperty() field!: string;
  @ApiProperty({
    enum: SKIP_REASONS,
    enumName: 'TranslationSkipReason',
    description:
      '`not-found`: el id no existe; `not-missing`: ya tiene inglés; `no-source`: el español está vacío; `legacy-plain`: dato plano legado',
  })
  reason!: TranslationSkipReason;
}

export class TranslationEstimateResponse implements TranslationEstimateOutput {
  @ApiProperty({ enum: TARGET_LOCALES, enumName: 'TranslationTargetLocale' })
  targetLocale!: TranslationTargetLocale;
  @ApiProperty({ type: [TranslationItemRefResponse] }) items!: TranslationItemRefResponse[];
  @ApiProperty({ type: [TranslationSkippedItemResponse] })
  skipped!: TranslationSkippedItemResponse[];
  @ApiProperty({ enum: [2], description: 'Siempre dos muestras por propuesta' }) samples!: 2;
  @ApiProperty({ description: 'Cuántas de las dos muestras ya están en caché (0, 1 o 2)' })
  cachedSamples!: number;
  @ApiProperty({
    description: 'Suma de las reservas del peor caso de las muestras sin caché, en USD',
    example: 0.0102,
  })
  maxUsd!: number;
  @ApiProperty({ description: 'Lo que queda del tope de IA del mes, en USD' })
  remainingUsd!: number;
  @ApiProperty({ description: '`maxUsd` entra en `remainingUsd`' }) fits!: boolean;
}

export class TranslationCheckResponse implements TranslationCheck {
  @ApiProperty() ok!: boolean;
  @ApiProperty({
    type: [String],
    description:
      'Lo del original que la propuesta perdió (cifras o términos), o el motivo de la forma (`count`, `length`)',
  })
  detail!: string[];
  @ApiProperty({
    type: [String],
    description: 'Cifras que la propuesta agrega y el original no tiene',
  })
  extra!: string[];
}

export class TranslationChecksResponse implements TranslationChecks {
  @ApiProperty({ type: TranslationCheckResponse }) present!: TranslationCheckResponse;
  @ApiProperty({ type: TranslationCheckResponse }) figures!: TranslationCheckResponse;
  @ApiProperty({ type: TranslationCheckResponse }) terms!: TranslationCheckResponse;
  @ApiProperty({ type: TranslationCheckResponse }) shape!: TranslationCheckResponse;
}

export class TranslationCandidateResponse implements TranslationCandidate {
  @ApiProperty({ enum: [1, 2] }) sample!: 1 | 2;
  @ApiProperty(STRING_OR_LIST) value!: string | string[];
  @ApiProperty({ description: 'La que el juez elige; en un empate, las dos' }) selected!: boolean;
  @ApiProperty({ type: TranslationChecksResponse }) checks!: TranslationChecksResponse;
}

export class TranslationProposalItemResponse
  extends TranslationItemRefResponse
  implements TranslationProposalItem
{
  @ApiProperty({ ...STRING_OR_LIST, description: 'El original en español, tal como está guardado' })
  source!: string | string[];
  @ApiProperty({ enum: TRANSLATION_OUTCOMES, enumName: 'TranslationOutcome' })
  outcome!: TranslationOutcome;
  @ApiProperty({ type: [TranslationCandidateResponse] })
  candidates!: TranslationCandidateResponse[];
}

export class TranslationSampleRunResponse implements TranslationSampleRun {
  @ApiProperty({ enum: [1, 2] }) sample!: 1 | 2;
  @ApiProperty({ nullable: true, type: String }) aiRunId!: string | null;
  @ApiProperty({
    example: 'SUCCEEDED',
    description: 'Estado de la corrida, o `BLOCKED` si no llegó a correr',
  })
  status!: string;
  @ApiProperty() cached!: boolean;
  @ApiProperty({ nullable: true, type: String, example: 'BudgetExhausted' })
  failureKind!: string | null;
  @ApiProperty({ nullable: true, type: String }) failureMessage!: string | null;
}

export class TranslationProposalResponse implements TranslationProposalOutput {
  @ApiProperty({ enum: TARGET_LOCALES, enumName: 'TranslationTargetLocale' })
  targetLocale!: TranslationTargetLocale;
  @ApiProperty({ type: [TranslationSampleRunResponse] }) samples!: TranslationSampleRunResponse[];
  @ApiProperty({ type: [TranslationProposalItemResponse] })
  items!: TranslationProposalItemResponse[];
  @ApiProperty({ type: [TranslationSkippedItemResponse] })
  skipped!: TranslationSkippedItemResponse[];
  @ApiProperty({ description: 'Costo real de las dos muestras, en USD (0 si están en caché)' })
  costUsd!: number;
}
