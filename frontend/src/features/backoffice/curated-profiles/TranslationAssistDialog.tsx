import { Check, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Textarea } from '@/shared/components/ui/textarea';
import { apiErrorMessage } from '@/shared/lib/api-client';
import {
  judgeWarnings,
  maxCostLine,
  remainingLine,
  sampleFailureLine,
  SKIP_REASON_TEXT,
  TRANSLATION_TEXT,
  usd4,
  MAX_TRANSLATION_ITEMS,
  type TranslationCandidate,
  type TranslationProposalItem,
} from './translation-assist-text';
import {
  useApplyTranslation,
  useProposeTranslations,
  useTranslationEstimate,
  type TranslationItemRef,
} from './use-translation-assist-api';

interface TranslationAssistDialogProps {
  /** Los faltantes a proponer, ya recortados a 25 y en el orden del aviso. */
  items: readonly TranslationItemRef[];
  /** Cuántos faltantes hay en total (más de 25 muestra la nota de «los primeros 25»). */
  total: number;
  onClose: () => void;
}

const errorText = (error: unknown, fallback: string): string =>
  apiErrorMessage(error) ?? (error instanceof Error ? error.message : fallback);

function Warnings({
  source,
  candidate,
}: {
  source: string | string[];
  candidate: TranslationCandidate;
}) {
  const warnings = judgeWarnings(source, candidate);
  if (warnings.length === 0) return null;
  return (
    <ul className="flex flex-col gap-0.5 text-xs text-danger-ink">
      {warnings.map((warning) => (
        <li key={warning} className="flex items-start gap-1.5">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {warning}
        </li>
      ))}
    </ul>
  );
}

function SourceBlock({ source }: { source: string | string[] }) {
  return (
    <div className="rounded-md bg-muted/50 px-3 py-2 text-sm">
      {Array.isArray(source) ? (
        <ul className="list-disc pl-5">
          {source.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      ) : (
        <p>{source}</p>
      )}
    </div>
  );
}

function EditableValue({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string | string[];
  disabled: boolean;
  onChange: (value: string | string[]) => void;
}) {
  if (Array.isArray(value)) {
    return (
      <div className="flex flex-col gap-2">
        {value.map((line, index) => (
          <Textarea
            key={index}
            aria-label={`${label} (inglés), ítem ${index + 1}`}
            value={line}
            disabled={disabled}
            onChange={(event) =>
              onChange(value.map((current, i) => (i === index ? event.target.value : current)))
            }
          />
        ))}
      </div>
    );
  }
  return (
    <Textarea
      aria-label={`${label} (inglés)`}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** Una propuesta por campo: original, candidata editable (o las dos si empataron) y su «Aplicar». */
function ProposalItemEditor({ item }: { item: TranslationProposalItem }) {
  const groupId = useId();
  const apply = useApplyTranslation();
  const selected = item.candidates.find((candidate) => candidate.selected);
  const isTie = item.outcome === 'tie';
  const [chosen, setChosen] = useState<number | null>(isTie ? null : (selected?.sample ?? null));
  const [value, setValue] = useState<string | string[] | null>(
    isTie ? null : (selected?.value ?? null),
  );
  const applied = apply.isSuccess;
  const active = item.candidates.find((candidate) => candidate.sample === chosen);

  const choose = (candidate: TranslationCandidate) => {
    setChosen(candidate.sample);
    setValue(candidate.value);
  };

  return (
    <li className="surface flex flex-col gap-2 px-3 py-3" aria-label={item.label}>
      <div>
        <h3 className="text-sm font-semibold">{item.label}</h3>
        <p className="text-xs text-text-dim">{item.name}</p>
      </div>
      <p className="text-xs font-medium text-text-dim">Original (español)</p>
      <SourceBlock source={item.source} />

      {item.outcome === 'none' && (
        <p className="text-sm text-text-dim">{TRANSLATION_TEXT.noProposal}</p>
      )}

      {isTie && (
        <div
          role="radiogroup"
          aria-labelledby={`${groupId}-legend`}
          className="flex flex-col gap-2"
        >
          <p id={`${groupId}-legend`} className="text-xs font-medium">
            Las dos muestras tienen la misma calidad: elegí una
          </p>
          {item.candidates.map((candidate) => (
            <label
              key={candidate.sample}
              className="flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm"
            >
              <input
                type="radio"
                name={groupId}
                className="mt-1"
                checked={chosen === candidate.sample}
                disabled={applied}
                onChange={() => choose(candidate)}
              />
              <span className="flex flex-col gap-1">
                <span className="font-medium">Muestra {candidate.sample}</span>
                <span>
                  {Array.isArray(candidate.value) ? candidate.value.join(' · ') : candidate.value}
                </span>
                <Warnings source={item.source} candidate={candidate} />
              </span>
            </label>
          ))}
        </div>
      )}

      {value !== null && (
        <>
          <p className="text-xs font-medium text-text-dim">Traducción al inglés (editable)</p>
          <EditableValue label={item.label} value={value} disabled={applied} onChange={setValue} />
          {!isTie && active && <Warnings source={item.source} candidate={active} />}
        </>
      )}

      {item.outcome !== 'none' && (
        <div className="flex flex-wrap items-center gap-3">
          {applied ? (
            <p
              role="status"
              className="flex items-center gap-1.5 text-sm font-medium text-success-ink"
            >
              <Check className="size-4" aria-hidden />
              {TRANSLATION_TEXT.applied}
            </p>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={value === null || apply.isPending}
              onClick={() => {
                if (value === null) return;
                apply.mutate({
                  target: { entity: item.entity, id: item.id, field: item.field },
                  source: item.source,
                  valueEn: value,
                });
              }}
            >
              {apply.isPending ? 'Aplicando…' : `Aplicar: ${item.label}`}
            </Button>
          )}
          {apply.isError && (
            <p role="alert" className="text-sm text-danger-ink">
              {errorText(apply.error, 'No se pudo aplicar la traducción')}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Diálogo de la traducción asistida (D15): muestra el costo antes de pedir nada, propone con dos
 * muestras y deja revisar, editar y aplicar campo por campo. Proponer no escribe: lo único que
 * guarda es «Aplicar», con las escrituras de siempre.
 */
export function TranslationAssistDialog({ items, total, onClose }: TranslationAssistDialogProps) {
  const estimate = useTranslationEstimate(items, true);
  const propose = useProposeTranslations();
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const close = () => {
    controller.current?.abort();
    onClose();
  };

  const run = (regenerate: boolean) => {
    controller.current?.abort();
    controller.current = new AbortController();
    propose.mutate({ items, regenerate, signal: controller.current.signal });
  };

  const data = estimate.data;
  const proposal = propose.data;
  const free = data?.cachedSamples === 2;
  const noItems = data !== undefined && data.items.length === 0;

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Proponer traducción al inglés</DialogTitle>
          <DialogDescription>
            Se piden dos muestras por campo y se elige la mejor. No se guarda nada hasta que apretás
            Aplicar.
          </DialogDescription>
        </DialogHeader>

        {total > MAX_TRANSLATION_ITEMS && (
          <p className="text-sm text-text-dim">{TRANSLATION_TEXT.firstOnly}</p>
        )}

        {estimate.isPending && (
          <p role="status" className="text-sm text-text-dim">
            Calculando el costo…
          </p>
        )}
        {estimate.isError && (
          <p role="alert" className="text-sm text-danger-ink">
            {errorText(estimate.error, 'No se pudo calcular el costo')}
          </p>
        )}

        {data && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">{free ? TRANSLATION_TEXT.free : maxCostLine(data.maxUsd)}</p>
            <p className="text-text-dim">{remainingLine(data.remainingUsd)}</p>
            {!free && <p className="text-xs text-text-dim">{TRANSLATION_TEXT.worstCase}</p>}
            {!data.fits && (
              <p role="status" className="font-medium text-danger-ink">
                {TRANSLATION_TEXT.noFit}
              </p>
            )}
            {data.skipped.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-text-dim">
                {data.skipped.map((skipped) => (
                  <li key={`${skipped.entity}:${skipped.id}:${skipped.field}`}>
                    Se omite {skipped.field}: {SKIP_REASON_TEXT[skipped.reason]}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-text-dim">
              {data.items.length === 1
                ? 'Se propone 1 campo'
                : `Se proponen ${data.items.length} campos`}
            </p>
          </div>
        )}

        {propose.isPending && (
          <p role="status" className="text-sm text-text-dim">
            Proponiendo…
          </p>
        )}
        {propose.isError && (
          <p role="alert" className="text-sm text-danger-ink">
            {errorText(propose.error, 'No se pudo proponer la traducción')}
          </p>
        )}

        {proposal && (
          <div className="flex flex-col gap-3">
            {proposal.samples.map((sample) => {
              const line = sampleFailureLine(sample);
              return line ? (
                <p key={sample.sample} className="text-xs text-text-dim">
                  {line}
                </p>
              ) : null;
            })}
            <p className="text-xs text-text-dim">Costo real: {usd4(proposal.costUsd)} USD</p>
            <ul className="flex flex-col gap-3">
              {proposal.items.map((item) => (
                <ProposalItemEditor
                  key={`${propose.submittedAt}:${item.entity}:${item.id}:${item.field}`}
                  item={item}
                />
              ))}
            </ul>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={close}>
            Cerrar
          </Button>
          {proposal ? (
            <Button
              type="button"
              variant="outline"
              disabled={propose.isPending || !data?.fits}
              onClick={() => run(true)}
            >
              <RefreshCw aria-hidden />
              Regenerar
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!data || !data.fits || noItems || propose.isPending}
              onClick={() => run(false)}
            >
              <Sparkles aria-hidden />
              {propose.isPending ? 'Proponiendo…' : 'Proponer'}
            </Button>
          )}
        </DialogFooter>
        {proposal && data && (
          <p className="text-xs text-text-dim">
            {data.cachedSamples === 0
              ? `Regenerar vuelve a llamar al modelo: ${maxCostLine(data.maxUsd)}`
              : 'Regenerar vuelve a llamar al modelo y se cobra de nuevo'}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
