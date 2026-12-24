import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { AI_TASK_RUNNER } from '../../../ai/application/ports/ai-support.ports';
import type { AiTaskRunner } from '../../../ai/application/services/ai-task-runner';
import { translationProposeEnTask } from '../../../ai/application/tasks/translation-propose-en.task';
import { GetAiUsageUseCase } from '../../../ai/application/use-cases/get-ai-usage.use-case';
import { AiDisabledError } from '../../../ai/domain/errors/ai.errors';
import { microToUsd } from '../../../ai/domain/estimate-cost';
import { resolveTranslationItems, toTaskSource } from '../build-translation-source';
import { explainRunnerError, NothingToTranslateError } from '../translation-errors';
import { TranslationContentLoader } from '../translation-content.loader';
import {
  TranslationEstimateOutput,
  TranslationRequestItem,
  TranslationTargetLocale,
} from '../translation-assist.output';
import { validateRequestItems } from '../validate-request-items';

export interface EstimateTranslationInput {
  readonly targetLocale: TranslationTargetLocale;
  readonly items: readonly TranslationRequestItem[];
  readonly signal?: AbortSignal;
}

/**
 * Cuánto costaría proponer estos campos (D10 y D12 de `add-ai-translation-assist`): lee lo guardado,
 * arma las dos muestras y le pide al runner la reserva de cada una. No reserva, no crea `AiRun` y no
 * llama a `messages`: es la misma cuenta que hará `ProposeTranslationsUseCase` al reservar.
 */
@Injectable()
export class EstimateTranslationProposalUseCase {
  constructor(
    @Inject(AI_TASK_RUNNER) private readonly runner: AiTaskRunner,
    private readonly loader: TranslationContentLoader,
    private readonly usage: GetAiUsageUseCase,
  ) {}

  async execute(
    input: EstimateTranslationInput,
  ): Promise<Result<TranslationEstimateOutput, DomainError>> {
    const invalid = validateRequestItems(input.items);
    if (invalid) return fail(invalid);
    // Con la IA apagada se responde eso mismo, antes de leer nada.
    if (!this.runner.enabled) return fail(new AiDisabledError());

    const content = await this.loader.load();
    const { items, skipped } = resolveTranslationItems(content, input.items);
    if (items.length === 0) return fail(new NothingToTranslateError());

    const signalOptions = input.signal ? { signal: input.signal } : {};
    const [one, two] = await Promise.all(
      ([1, 2] as const).map((sample) =>
        this.runner.estimate(translationProposeEnTask, toTaskSource(items, sample), signalOptions),
      ),
    );
    if (!one.ok) return fail(explainRunnerError(one.error, items));
    if (!two.ok) return fail(explainRunnerError(two.error, items));

    const maxMicroUsd = one.value.reservationMicroUsd + two.value.reservationMicroUsd;
    const usage = await this.usage.execute();
    const maxUsd = microToUsd(maxMicroUsd);
    return ok({
      targetLocale: input.targetLocale,
      items: items.map(({ entity, id, field, kind, label, name }) => ({
        entity,
        id,
        field,
        kind,
        label,
        name,
      })),
      skipped,
      samples: 2,
      cachedSamples: [one.value, two.value].filter((estimate) => estimate.cached).length,
      maxUsd,
      remainingUsd: usage.remainingUsd,
      fits: maxUsd <= usage.remainingUsd,
    });
  }
}
