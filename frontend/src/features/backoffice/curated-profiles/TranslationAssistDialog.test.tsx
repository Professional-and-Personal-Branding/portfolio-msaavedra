import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { delay } from 'msw';

import {
  makeAdminProfile,
  makeCandidate,
  makeEstimate,
  makeProposal,
  makeProposalItem,
  PASSING_CHECKS,
} from '@/test/fixtures/translation';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { TranslationAssistDialog } from './TranslationAssistDialog';
import type { TranslationItemRef } from './use-translation-assist-api';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const WAIT = { timeout: 5000 };
const ITEMS = [{ entity: 'experience' as const, id: 'exp-1', field: 'summary' }];

interface Calls {
  estimate: number;
  proposals: unknown[];
  writes: Array<{ method: string; url: string; body: unknown }>;
}

function serve(
  options: {
    estimate?: ReturnType<typeof makeEstimate>;
    proposal?: ReturnType<typeof makeProposal>;
    patch?: () => Response | Promise<Response>;
    onClose?: () => void;
  } = {},
): Calls {
  const calls: Calls = { estimate: 0, proposals: [], writes: [] };
  server.use(
    http.get(`${API}/admin/translations/estimate`, () => {
      calls.estimate += 1;
      return HttpResponse.json(options.estimate ?? makeEstimate());
    }),
    http.post(`${API}/admin/translations/proposals`, async ({ request }) => {
      calls.proposals.push(await request.json());
      return HttpResponse.json(options.proposal ?? makeProposal(), { status: 201 });
    }),
    http.patch(`${API}/admin/experiences/:id`, async ({ request }) => {
      calls.writes.push({ method: 'PATCH', url: request.url, body: await request.json() });
      return options.patch ? options.patch() : HttpResponse.json({ id: 'exp-1' });
    }),
    http.put(`${API}/admin/profile`, async ({ request }) => {
      calls.writes.push({ method: 'PUT', url: request.url, body: await request.json() });
      return HttpResponse.json(makeAdminProfile());
    }),
    http.get(`${API}/admin/profile`, () => HttpResponse.json(makeAdminProfile())),
    ...adminHandlers,
  );
  return calls;
}

function open(items: readonly TranslationItemRef[] = ITEMS, total = items.length) {
  let closed = 0;
  renderWithProviders(
    <TranslationAssistDialog
      items={items}
      total={total}
      onClose={() => {
        closed += 1;
      }}
    />,
  );
  return { closed: () => closed };
}

const propose = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Proponer' }, WAIT));
};

describe('TranslationAssistDialog — costo antes de proponer', () => {
  it('muestra la estimación sin mandar ningún POST', async () => {
    const calls = serve();
    open();
    expect(
      await screen.findByText('Hasta 0,0102 USD por 2 muestras', undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.getByText('Quedan 9,5000 USD del tope del mes')).toBeInTheDocument();
    expect(
      screen.getByText('Es el peor caso: lo que se cobra suele ser bastante menos.'),
    ).toBeInTheDocument();
    expect(calls.estimate).toBe(1);
    expect(calls.proposals).toEqual([]);
  });

  it('sin tope alcanzado: «No alcanza el tope del mes» y Proponer deshabilitado', async () => {
    serve({ estimate: makeEstimate({ fits: false, remainingUsd: 0.001 }) });
    open();
    expect(
      await screen.findByText('No alcanza el tope del mes', undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Proponer' })).toBeDisabled();
  });

  it('con las dos muestras en caché: «Sin costo»', async () => {
    serve({ estimate: makeEstimate({ cachedSamples: 2, maxUsd: 0 }) });
    open();
    expect(
      await screen.findByText('Sin costo: estas propuestas ya están guardadas', undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Hasta/)).toBeNull();
  });

  it('lista los campos omitidos con su motivo', async () => {
    serve({
      estimate: makeEstimate({
        skipped: [{ entity: 'experience', id: 'exp-2', field: 'role', reason: 'not-missing' }],
      }),
    });
    open();
    expect(
      await screen.findByText('Se omite role: ya tiene inglés', undefined, WAIT),
    ).toBeInTheDocument();
  });

  it('más de 25 faltantes: avisa que se proponen los primeros 25', async () => {
    serve();
    open(ITEMS, 31);
    expect(
      await screen.findByText(
        'Se proponen los primeros 25; aplicá y volvé a pedir el resto.',
        undefined,
        WAIT,
      ),
    ).toBeInTheDocument();
  });

  it('un error de la estimación queda en un alert con el mensaje de la API', async () => {
    server.use(
      http.get(`${API}/admin/translations/estimate`, () =>
        HttpResponse.json(
          { statusCode: 422, message: 'La IA está apagada en este servidor' },
          { status: 422 },
        ),
      ),
      ...adminHandlers,
    );
    open();
    expect(await screen.findByRole('alert', undefined, WAIT)).toHaveTextContent(
      'La IA está apagada en este servidor',
    );
    expect(screen.getByRole('button', { name: 'Proponer' })).toBeDisabled();
  });
});

describe('TranslationAssistDialog — revisar y aplicar', () => {
  it('proponer manda el POST y no escribe nada', async () => {
    const calls = serve();
    const user = userEvent.setup();
    open();
    await propose(user);
    expect(
      await screen.findByLabelText('Experiencias · Resumen (inglés)', undefined, WAIT),
    ).toHaveValue('Led 30 people with CI/CD since 2019.');
    expect(calls.proposals).toEqual([
      { targetLocale: 'en', items: [{ entity: 'experience', id: 'exp-1', field: 'summary' }] },
    ]);
    expect(calls.writes).toEqual([]);
  });

  it('aplicar el resumen manda un solo PATCH con es y en, y pasa a «Aplicado»', async () => {
    const calls = serve();
    const user = userEvent.setup();
    open();
    await propose(user);
    const field = await screen.findByLabelText('Experiencias · Resumen (inglés)', undefined, WAIT);
    await user.clear(field);
    await user.type(field, 'Led 30 engineers since 2019.');
    await user.click(screen.getByRole('button', { name: 'Aplicar: Experiencias · Resumen' }));
    expect(await screen.findByText('Aplicado', undefined, WAIT)).toBeInTheDocument();
    expect(calls.writes).toHaveLength(1);
    expect(calls.writes[0]).toMatchObject({
      method: 'PATCH',
      body: {
        summary: {
          es: 'Lideré 30 personas con CI/CD desde 2019.',
          en: 'Led 30 engineers since 2019.',
        },
      },
    });
    expect(calls.writes[0]?.url).toMatch(/\/admin\/experiences\/exp-1$/);
  });

  it('el perfil base lee el perfil fresco (GET) y manda un PUT con solo ese campo cambiado', async () => {
    const calls = serve({
      proposal: makeProposal({
        items: [
          makeProposalItem({
            entity: 'profile',
            id: 'pf-1',
            field: 'availability.modality',
            label: 'Perfil base · Disponibilidad: modalidad',
            source: 'Remoto',
            candidates: [makeCandidate({ value: 'Remote' })],
          }),
        ],
      }),
    });
    const user = userEvent.setup();
    open([{ entity: 'profile', id: 'pf-1', field: 'availability.modality' }]);
    await propose(user);
    await user.click(
      await screen.findByRole(
        'button',
        { name: 'Aplicar: Perfil base · Disponibilidad: modalidad' },
        WAIT,
      ),
    );
    expect(await screen.findByText('Aplicado', undefined, WAIT)).toBeInTheDocument();
    expect(calls.writes).toHaveLength(1);
    expect(calls.writes[0]).toMatchObject({
      method: 'PUT',
      body: { availability: { modality: { es: 'Remoto', en: 'Remote' } } },
    });
  });

  it('un error del PATCH queda en el ítem como alert y no marca Aplicado', async () => {
    serve({
      patch: () =>
        HttpResponse.json({ statusCode: 400, message: 'El resumen no es válido' }, { status: 400 }),
    });
    const user = userEvent.setup();
    open();
    await propose(user);
    await user.click(
      await screen.findByRole('button', { name: 'Aplicar: Experiencias · Resumen' }, WAIT),
    );
    expect(await screen.findByRole('alert', undefined, WAIT)).toHaveTextContent(
      'El resumen no es válido',
    );
    expect(screen.queryByText('Aplicado')).toBeNull();
  });

  it('el aviso del juez va como texto junto a la candidata y se puede aplicar igual', async () => {
    const calls = serve({
      proposal: makeProposal({
        items: [
          makeProposalItem({
            candidates: [
              makeCandidate({
                value: 'Led people with Kubernetes.',
                checks: {
                  ...PASSING_CHECKS,
                  figures: { ok: false, detail: ['2019'], extra: [] },
                  terms: { ok: false, detail: ['CI/CD'], extra: [] },
                  shape: { ok: false, detail: ['length'], extra: [] },
                },
              }),
            ],
          }),
        ],
      }),
    });
    const user = userEvent.setup();
    open();
    await propose(user);
    expect(
      await screen.findByText('Revisá las cifras: el original tiene 30 y 2019', undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.getByText('Falta el término: CI/CD')).toBeInTheDocument();
    expect(screen.getByText('El largo es muy distinto del original')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aplicar: Experiencias · Resumen' }));
    expect(await screen.findByText('Aplicado', undefined, WAIT)).toBeInTheDocument();
    expect(calls.writes).toHaveLength(1);
  });

  it('los logros se editan ítem por ítem y viajan como lista', async () => {
    const calls = serve({
      proposal: makeProposal({
        items: [
          makeProposalItem({
            field: 'highlights',
            kind: 'list',
            label: 'Experiencias · Logros',
            source: ['Uno', 'Dos'],
            candidates: [makeCandidate({ value: ['One', 'Two'] })],
          }),
        ],
      }),
    });
    const user = userEvent.setup();
    open([{ entity: 'experience', id: 'exp-1', field: 'highlights' }]);
    await propose(user);
    expect(
      await screen.findByLabelText('Experiencias · Logros (inglés), ítem 2', undefined, WAIT),
    ).toHaveValue('Two');
    await user.click(screen.getByRole('button', { name: 'Aplicar: Experiencias · Logros' }));
    await screen.findByText('Aplicado', undefined, WAIT);
    expect(calls.writes[0]?.body).toEqual({
      highlights: { es: ['Uno', 'Dos'], en: ['One', 'Two'] },
    });
  });

  it('una sola muestra: dice el motivo', async () => {
    serve({
      proposal: makeProposal({
        samples: [
          {
            sample: 1,
            aiRunId: 'r1',
            status: 'SUCCEEDED',
            cached: false,
            failureKind: null,
            failureMessage: null,
          },
          {
            sample: 2,
            aiRunId: null,
            status: 'BLOCKED',
            cached: false,
            failureKind: 'BudgetExhausted',
            failureMessage: 'Se alcanzó el tope de IA del mes',
          },
        ],
      }),
    });
    const user = userEvent.setup();
    open();
    await propose(user);
    expect(
      await screen.findByText(
        'Una sola muestra: Se alcanzó el tope de IA del mes',
        undefined,
        WAIT,
      ),
    ).toBeInTheDocument();
  });

  it('sin propuesta para un campo: lo dice y no ofrece aplicar', async () => {
    serve({
      proposal: makeProposal({ items: [makeProposalItem({ outcome: 'none', candidates: [] })] }),
    });
    const user = userEvent.setup();
    open();
    await propose(user);
    expect(
      await screen.findByText('No hubo propuesta para este campo', undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Aplicar/ })).toBeNull();
  });

  it('Regenerar manda el POST con regenerate: true', async () => {
    const calls = serve();
    const user = userEvent.setup();
    open();
    await propose(user);
    await user.click(await screen.findByRole('button', { name: 'Regenerar' }, WAIT));
    await waitFor(() => expect(calls.proposals).toHaveLength(2), WAIT);
    expect(calls.proposals[1]).toMatchObject({ regenerate: true });
  });
});

describe('TranslationAssistDialog — empate', () => {
  const tie = () =>
    makeProposal({
      items: [
        makeProposalItem({
          outcome: 'tie',
          candidates: [
            makeCandidate({ sample: 1, value: 'Led 30 people since 2019.' }),
            makeCandidate({ sample: 2, value: 'Managed 30 people since 2019.' }),
          ],
        }),
      ],
    });

  it('muestra un radiogroup, no precarga nada y la elegida carga el campo editable', async () => {
    const calls = serve({ proposal: tie() });
    const user = userEvent.setup();
    open();
    await propose(user);
    const group = await screen.findByRole('radiogroup', undefined, WAIT);
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByLabelText('Experiencias · Resumen (inglés)')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Aplicar/ })).not.toBeNull();
    expect(screen.getByRole('button', { name: /^Aplicar/ })).toBeDisabled();

    await user.click(within(group).getByRole('radio', { name: /Muestra 2/ }));
    expect(screen.getByLabelText('Experiencias · Resumen (inglés)')).toHaveValue(
      'Managed 30 people since 2019.',
    );
    await user.click(screen.getByRole('button', { name: /^Aplicar/ }));
    await screen.findByText('Aplicado', undefined, WAIT);
    expect(calls.writes[0]?.body).toMatchObject({
      summary: { en: 'Managed 30 people since 2019.' },
    });
  });

  it('axe: sin violaciones en el diálogo con un empate', async () => {
    serve({ proposal: tie() });
    const user = userEvent.setup();
    open();
    await propose(user);
    await screen.findByRole('radiogroup', undefined, WAIT);
    // jsdom no calcula estilos: el contraste lo verifica `a11y:check` sobre la app real.
    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('TranslationAssistDialog — cierre', () => {
  it('cerrar el diálogo mientras propone aborta la petición', async () => {
    let aborted = false;
    server.use(
      http.get(`${API}/admin/translations/estimate`, () => HttpResponse.json(makeEstimate())),
      http.post(`${API}/admin/translations/proposals`, async ({ request }) => {
        request.signal.addEventListener('abort', () => {
          aborted = true;
        });
        await delay(1500);
        return HttpResponse.json(makeProposal(), { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const { closed } = open();
    await propose(user);
    await screen.findByText('Proponiendo…', { selector: 'p' }, WAIT);
    // Hay dos «Cerrar»: la X de `DialogContent` y el botón del pie; se usa el del pie.
    await user.click(screen.getAllByRole('button', { name: 'Cerrar' }).at(-1) as HTMLElement);
    expect(closed()).toBe(1);
    await waitFor(() => expect(aborted).toBe(true), WAIT);
  });
});
