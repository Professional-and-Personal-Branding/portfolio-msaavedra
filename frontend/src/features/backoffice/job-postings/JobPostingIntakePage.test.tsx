import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { makeJobPosting, makeSuggestion } from '@/test/fixtures/job-postings';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import type {
  AdminCuratedProfile,
  BaseProfileCandidate,
  JobPosting,
  JobPostingSuggestion,
} from '../shared/admin-types';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function Probe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

interface Setup {
  list?: JobPosting[];
  posting?: JobPosting;
  suggestion?: JobPostingSuggestion;
  /** Perfiles base sugeridos; por defecto, ninguno. */
  candidates?: BaseProfileCandidate[];
  extra?: Parameters<typeof server.use>;
}

/** Abre la pantalla con la API simulada; devuelve lo que el servidor recibió. */
async function openPage(route = '/admin/perfiles/desde-vacante', setup: Setup = {}) {
  const calls = { imports: [] as unknown[], drafts: [] as unknown[], deletes: [] as string[] };
  const posting = setup.posting ?? makeJobPosting();
  server.use(
    ...(setup.extra ?? []),
    http.get(`${API}/admin/job-postings`, () => HttpResponse.json(setup.list ?? [])),
    http.get(`${API}/admin/job-postings/:id/suggestion`, () =>
      HttpResponse.json(setup.suggestion ?? makeSuggestion()),
    ),
    http.get(`${API}/admin/curated-profiles/base-candidates`, () =>
      HttpResponse.json({ candidates: setup.candidates ?? [] }),
    ),
    http.get(`${API}/admin/job-postings/:id`, () => HttpResponse.json(posting)),
    http.delete(`${API}/admin/job-postings/:id`, ({ params }) => {
      calls.deletes.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
    ...adminHandlers,
  );
  const storage = JSON.stringify([
    Object.entries(localStorage).sort(),
    Object.entries(sessionStorage).sort(),
  ]);
  renderWithProviders(
    <>
      <AppRouter />
      <Probe />
    </>,
    { route },
  );
  await screen.findByRole('heading', { name: 'Crear desde una vacante' });
  return { calls, storage };
}

const importHandler = (
  calls: { imports: unknown[] },
  response: () => Response | Promise<Response>,
) =>
  http.post(`${API}/admin/job-postings`, async ({ request }) => {
    calls.imports.push(await request.json());
    return response();
  });

describe('JobPostingIntakePage — importación', () => {
  it('con la lista vacía dice «Todavía no importaste vacantes»', async () => {
    await openPage();
    expect(await screen.findByText('Todavía no importaste vacantes')).toBeInTheDocument();
  });

  it('analiza una URL, muestra la vacante, la cobertura y deja los sugeridos marcados', async () => {
    const user = userEvent.setup();
    const calls = { imports: [] as unknown[] };
    await openPage('/admin/perfiles/desde-vacante', {
      extra: [importHandler(calls, () => HttpResponse.json(makeJobPosting(), { status: 201 }))],
    });

    await user.type(screen.getByLabelText('URL de la vacante'), 'https://jobs.lever.co/acme/abc');
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));

    expect((await screen.findAllByText('Vacante importada')).length).toBeGreaterThan(0);
    expect(calls.imports).toEqual([{ url: 'https://jobs.lever.co/acme/abc' }]);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/admin/perfiles/desde-vacante?vacante=jp-1',
      ),
    );

    expect(
      await screen.findByRole('heading', { name: 'Senior Platform Engineer' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Cubre 2 de 4 requisitos detectados (50 %)' }),
    ).toBeInTheDocument();

    // Con respaldo: casillas marcadas y evidencia; sin respaldo: sin casilla.
    expect(screen.getByRole('checkbox', { name: 'java' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'spring-boot' })).toBeChecked();
    expect(screen.getByText('en 3 ítems')).toBeInTheDocument();
    expect(screen.getByText('en 1 ítem')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'kubernetes' })).toBeNull();
    expect(screen.getByText('kubernetes')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: /Ver la vacante/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText(/El texto se borra el /)).toBeInTheDocument();
  });

  it('una vacante ya importada se anuncia como «Vacante actualizada» (200)', async () => {
    const user = userEvent.setup();
    const calls = { imports: [] as unknown[] };
    await openPage('/admin/perfiles/desde-vacante', {
      extra: [importHandler(calls, () => HttpResponse.json(makeJobPosting(), { status: 200 }))],
    });
    await user.type(screen.getByLabelText('URL de la vacante'), 'https://jobs.lever.co/acme/abc');
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));
    expect((await screen.findAllByText('Vacante actualizada')).length).toBeGreaterThan(0);
  });

  it('valida en el cliente: URL vacía y http:// no llaman a la API', async () => {
    const user = userEvent.setup();
    const calls = { imports: [] as unknown[] };
    await openPage('/admin/perfiles/desde-vacante', {
      extra: [importHandler(calls, () => HttpResponse.json(makeJobPosting(), { status: 201 }))],
    });
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));
    expect(await screen.findByText('Pegá la URL de la vacante')).toBeInTheDocument();

    await user.type(screen.getByLabelText('URL de la vacante'), 'http://x.acme.com/1');
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));
    expect(await screen.findByText('Usá una URL que empiece con https://')).toBeInTheDocument();
    expect(calls.imports).toEqual([]);
  });

  it('un 422 de portal cerrado va en role="alert" y «Pegar el texto» pasa a Texto con la URL de referencia', async () => {
    const user = userEvent.setup();
    const calls = { imports: [] as unknown[] };
    const message =
      '«LinkedIn» no permite leer sus vacantes. Copiá el texto de la vacante y pegalo en «Texto».';
    await openPage('/admin/perfiles/desde-vacante', {
      extra: [
        importHandler(calls, () =>
          HttpResponse.json(
            { statusCode: 422, error: 'Unprocessable Entity', message },
            { status: 422 },
          ),
        ),
      ],
    });
    await user.type(
      screen.getByLabelText('URL de la vacante'),
      'https://www.linkedin.com/jobs/view/123',
    );
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));

    const alert = await screen.findByText(message);
    expect(alert.closest('[role="alert"]')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Pegar el texto' }));
    expect(screen.getByRole('radio', { name: 'Texto' })).toBeChecked();
    expect(screen.getByLabelText('URL de referencia')).toHaveValue(
      'https://www.linkedin.com/jobs/view/123',
    );
    expect(screen.queryByText(message)).toBeNull();
  });

  it('un texto pegado manda text y la referencia, y no la URL', async () => {
    const user = userEvent.setup();
    const calls = { imports: [] as unknown[] };
    await openPage('/admin/perfiles/desde-vacante', {
      extra: [importHandler(calls, () => HttpResponse.json(makeJobPosting(), { status: 201 }))],
    });
    await user.click(screen.getByRole('radio', { name: 'Texto' }));
    await user.click(screen.getByLabelText('Texto de la vacante'));
    await user.paste('Líder técnico. '.repeat(5));
    await user.type(screen.getByLabelText('URL de referencia'), 'https://www.linkedin.com/jobs/1');
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));

    await screen.findAllByText('Vacante importada');
    expect(calls.imports).toEqual([
      { text: 'Líder técnico. '.repeat(5).trim(), referenceUrl: 'https://www.linkedin.com/jobs/1' },
    ]);
  });

  it('un 429 muestra su mensaje literal', async () => {
    const user = userEvent.setup();
    const calls = { imports: [] as unknown[] };
    await openPage('/admin/perfiles/desde-vacante', {
      extra: [
        importHandler(calls, () =>
          HttpResponse.json(
            { statusCode: 429, message: 'ThrottlerException: Too Many Requests' },
            { status: 429 },
          ),
        ),
      ],
    });
    await user.type(screen.getByLabelText('URL de la vacante'), 'https://jobs.lever.co/acme/abc');
    await user.click(screen.getByRole('button', { name: 'Analizar vacante' }));
    expect(
      await screen.findByText('Hiciste muchas importaciones seguidas. Esperá un minuto.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pegar el texto' })).toBeNull();
  });
});

describe('JobPostingIntakePage — borrador', () => {
  it('Crear borrador manda solo los tags marcados y navega al constructor con el toast', async () => {
    const user = userEvent.setup();
    const drafts: unknown[] = [];
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [
        http.post(`${API}/admin/curated-profiles/from-job-posting`, async ({ request }) => {
          drafts.push(await request.json());
          return HttpResponse.json(makeAdminCuratedProfile({ id: 'cp-9', slug: 'borrador' }), {
            status: 201,
          });
        }),
        http.get(`${API}/admin/curated-profiles/:id`, () =>
          HttpResponse.json(makeAdminCuratedProfile({ id: 'cp-9', slug: 'borrador' })),
        ),
      ],
    });
    await screen.findByRole('heading', { name: /Cubre 2 de 4/ });
    await user.click(screen.getByRole('checkbox', { name: 'spring-boot' })); // desmarca
    await user.type(screen.getByLabelText('Slug (opcional)'), 'mi-borrador');
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));

    expect(
      await screen.findByText('Borrador creado. Es privado hasta que lo publiques.'),
    ).toBeInTheDocument();
    expect(drafts).toEqual([
      {
        jobPostingId: 'jp-1',
        filterTags: ['java'],
        title: 'Senior Platform Engineer',
        slug: 'mi-borrador',
      },
    ]);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/admin/perfiles/cp-9'),
    );
  });

  it('con cero tags elegidos dice «Elegí al menos un tag» y no llama a la API', async () => {
    const user = userEvent.setup();
    const drafts: unknown[] = [];
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [
        http.post(`${API}/admin/curated-profiles/from-job-posting`, async ({ request }) => {
          drafts.push(await request.json());
          return HttpResponse.json(makeAdminCuratedProfile(), { status: 201 });
        }),
      ],
    });
    await screen.findByRole('heading', { name: /Cubre 2 de 4/ });
    await user.click(screen.getByRole('checkbox', { name: 'java' }));
    await user.click(screen.getByRole('checkbox', { name: 'spring-boot' }));
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));
    expect(await screen.findByText('Elegí al menos un tag')).toBeInTheDocument();
    expect(drafts).toEqual([]);
  });

  it('un 409 de slug ocupado se explica en pantalla sin navegar', async () => {
    const user = userEvent.setup();
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [
        http.post(`${API}/admin/curated-profiles/from-job-posting`, () =>
          HttpResponse.json(
            { statusCode: 409, message: 'Perfil curado: el slug "x" ya existe' },
            { status: 409 },
          ),
        ),
      ],
    });
    await screen.findByRole('heading', { name: /Cubre 2 de 4/ });
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));
    expect(await screen.findByText('Perfil curado: el slug "x" ya existe')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/perfiles/desde-vacante');
  });

  it('sin requisitos detectados lo dice y no ofrece casillas', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      suggestion: makeSuggestion({
        coverage: { covered: [], uncovered: [], detectedCount: 0, coveredCount: 0, ratio: null },
        suggestedFilterTags: [],
      }),
    });
    expect(
      await screen.findByRole('heading', {
        name: 'No detectamos requisitos conocidos en esta vacante',
      }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });
});

describe('JobPostingIntakePage — vacantes importadas', () => {
  const list = [
    makeJobPosting({ id: 'jp-1' }),
    makeJobPosting({ id: 'jp-2', title: 'Data Engineer', company: null, source: 'PASTED' }),
  ];

  it('Abrir pone ?vacante={id} en la URL y recargar con ella abre el análisis', async () => {
    const user = userEvent.setup();
    await openPage('/admin/perfiles/desde-vacante', { list });
    const row = (await screen.findByText('Data Engineer')).closest('tr') as HTMLElement;
    expect(within(row).getByText('Texto pegado')).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'Abrir Data Engineer' }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/admin/perfiles/desde-vacante?vacante=jp-2',
    );
  });

  it('abrir la URL con ?vacante=jp-1 muestra el análisis sin hacer clic', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', { list });
    expect(
      await screen.findByRole('heading', { name: 'Senior Platform Engineer', level: 2 }),
    ).toBeInTheDocument();
  });

  it('una vacante que ya no existe (404) lo avisa en un alert', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-x', {
      extra: [
        http.get(`${API}/admin/job-postings/:id`, () =>
          HttpResponse.json({ statusCode: 404, message: 'no' }, { status: 404 }),
        ),
        http.get(`${API}/admin/job-postings/:id/suggestion`, () =>
          HttpResponse.json({ statusCode: 404, message: 'no' }, { status: 404 }),
        ),
      ],
    });
    expect(await screen.findByText('Esa vacante ya no existe.')).toBeInTheDocument();
  });

  it('Borrar pide confirmación y llama a la API solo al confirmar', async () => {
    const user = userEvent.setup();
    const { calls } = await openPage('/admin/perfiles/desde-vacante', { list });
    await user.click(await screen.findByRole('button', { name: 'Borrar Data Engineer' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(calls.deletes).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Borrar' }));
    expect(await screen.findByText('Vacante borrada')).toBeInTheDocument();
    expect(calls.deletes).toEqual(['jp-2']);
  });

  it('Registrar postulación navega a Postulaciones con la vacante y no escribe nada', async () => {
    const user = userEvent.setup();
    let writes = 0;
    server.use(
      http.post(`${API}/admin/applications/register`, () => {
        writes += 1;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', { list });
    const link = await screen.findByRole('link', { name: 'Registrar postulación' });
    expect(link).toHaveAttribute('href', '/admin/postulaciones?nueva=1&vacante=jp-1');
    await user.click(link);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/admin/postulaciones?nueva=1&vacante=jp-1',
      ),
    );
    expect(writes).toBe(0);
  });

  it('la confirmación de borrar avisa que perfiles y postulaciones se conservan sin el vínculo', async () => {
    const user = userEvent.setup();
    await openPage('/admin/perfiles/desde-vacante', { list });
    await user.click(await screen.findByRole('button', { name: 'Borrar Data Engineer' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText(
        'Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella se conservan sin el vínculo, y sus postulaciones también.',
      ),
    ).toBeInTheDocument();
  });

  it('con el texto purgado dice cuándo se borró y no muestra la descripción', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      posting: makeJobPosting({ description: null, textPurged: true }),
    });
    expect(await screen.findByText(/El texto se borró el /)).toBeInTheDocument();
    expect(screen.queryByText('Descripción de la vacante')).toBeNull();
  });

  it('no escribe en localStorage ni sessionStorage', async () => {
    const user = userEvent.setup();
    const { storage } = await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', { list });
    await screen.findByRole('heading', { name: /Cubre 2 de 4/ });
    await user.click(screen.getByRole('checkbox', { name: 'java' }));
    expect(
      JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()]),
    ).toBe(storage);
  });
});

// add-intake-smart-defaults: punto de partida, slug neutro y perfiles creados desde la vacante.
const candidate = (overrides: Partial<BaseProfileCandidate> = {}): BaseProfileCandidate => ({
  id: 'cp-base',
  slug: 'ejemplo-backend',
  title: { es: 'Ejemplo Backend', en: 'Example Backend' },
  visibility: 'PUBLIC',
  matchedTags: ['java', 'spring-boot'],
  matchedCount: 2,
  filterTagCount: 3,
  ...overrides,
});

const THREE = [
  candidate(),
  candidate({
    id: 'cp-over',
    slug: 'ejemplo-overrides',
    title: { es: 'Ejemplo Overrides', en: 'Example Overrides' },
    matchedTags: ['java'],
    matchedCount: 1,
    filterTagCount: 2,
  }),
  candidate({
    id: 'cp-prot',
    slug: 'ejemplo-protegido',
    title: { es: 'Ejemplo Protegido', en: 'Example Protected' },
    visibility: 'PROTECTED',
    matchedTags: ['leadership'],
    matchedCount: 1,
    filterTagCount: 2,
  }),
];

/** Captura el cuerpo de `POST …/from-job-posting` y navega al constructor del perfil creado. */
const captureDraft = (drafts: unknown[]) => [
  http.post(`${API}/admin/curated-profiles/from-job-posting`, async ({ request }) => {
    drafts.push(await request.json());
    return HttpResponse.json(makeAdminCuratedProfile({ id: 'cp-9', slug: 'borrador' }), {
      status: 201,
    });
  }),
  http.get(`${API}/admin/curated-profiles/cp-9`, () =>
    HttpResponse.json(makeAdminCuratedProfile({ id: 'cp-9', slug: 'borrador' })),
  ),
];

describe('JobPostingIntakePage — punto de partida', () => {
  it('muestra Empezar de cero y los tres candidatos, con el primero marcado y su detalle', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', { candidates: THREE });
    const group = await screen.findByRole('group', { name: 'Punto de partida' });
    await within(group).findByRole('radio', { name: /Ejemplo Protegido/ }, { timeout: 5000 });
    expect(within(group).getAllByRole('radio')).toHaveLength(4);
    expect(within(group).getByRole('radio', { name: /Empezar de cero/ })).not.toBeChecked();
    expect(within(group).getByRole('radio', { name: /Ejemplo Backend/ })).toBeChecked();
    expect(within(group).getByText('Comparte 2 de sus 3 tags: java, spring-boot')).toBeVisible();
    expect(within(group).getByText('Protegido')).toBeInTheDocument();
    expect(within(group).getByText('/ejemplo-overrides')).toBeInTheDocument();
  });

  it('Crear borrador manda el baseProfileId del candidato preseleccionado', async () => {
    const user = userEvent.setup();
    const drafts: unknown[] = [];
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      candidates: THREE,
      extra: captureDraft(drafts),
    });
    await screen.findByRole('radio', { name: /Ejemplo Backend/ }, { timeout: 5000 });
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));
    await waitFor(() => expect(drafts).toHaveLength(1));
    expect(drafts).toEqual([
      {
        jobPostingId: 'jp-1',
        filterTags: ['java', 'spring-boot'],
        title: 'Senior Platform Engineer',
        baseProfileId: 'cp-base',
      },
    ]);
  });

  it('elegir otro candidato manda el suyo; Empezar de cero no manda baseProfileId', async () => {
    const user = userEvent.setup();
    const drafts: unknown[] = [];
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      candidates: THREE,
      extra: captureDraft(drafts),
    });
    await user.click(
      await screen.findByRole('radio', { name: /Ejemplo Protegido/ }, { timeout: 5000 }),
    );
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));
    await waitFor(() => expect(drafts).toHaveLength(1));
    expect(drafts[0]).toMatchObject({ baseProfileId: 'cp-prot' });
  });

  it('Empezar de cero: el cuerpo no trae baseProfileId', async () => {
    const user = userEvent.setup();
    const drafts: unknown[] = [];
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      candidates: THREE,
      extra: captureDraft(drafts),
    });
    await user.click(await screen.findByRole('radio', { name: /Empezar de cero/ }));
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));
    await waitFor(() => expect(drafts).toHaveLength(1));
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).not.toHaveProperty('baseProfileId');
  });

  it('sin candidatos queda Empezar de cero con su aviso', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', { candidates: [] });
    expect(
      await screen.findByText('Ningún perfil comparte tags con esta vacante.', undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Empezar de cero/ })).toBeChecked();
  });

  it('si la consulta falla, queda Empezar de cero con su aviso y Crear borrador sigue disponible', async () => {
    const user = userEvent.setup();
    const drafts: unknown[] = [];
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [
        http.get(`${API}/admin/curated-profiles/base-candidates`, () =>
          HttpResponse.json({ statusCode: 500, message: 'x' }, { status: 500 }),
        ),
        ...captureDraft(drafts),
      ],
    });
    expect(
      await screen.findByText('No se pudieron cargar los perfiles sugeridos.', undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Empezar de cero/ })).toBeChecked();
    const button = screen.getByRole('button', { name: 'Crear borrador' });
    expect(button).toBeEnabled();
    await user.click(button);
    await waitFor(() => expect(drafts).toHaveLength(1));
    expect(drafts[0]).not.toHaveProperty('baseProfileId');
  });

  it('un 400 por «El perfil base ya no existe» se explica y deja elegir Empezar de cero', async () => {
    const user = userEvent.setup();
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      candidates: THREE,
      extra: [
        http.post(`${API}/admin/curated-profiles/from-job-posting`, () =>
          HttpResponse.json(
            { statusCode: 400, message: 'El perfil base ya no existe' },
            { status: 400 },
          ),
        ),
      ],
    });
    await screen.findByRole('radio', { name: /Ejemplo Backend/ }, { timeout: 5000 });
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }));
    const alert = await screen.findByText('El perfil base ya no existe');
    expect(alert.closest('[role="alert"]')).not.toBeNull();
    await user.click(screen.getByRole('radio', { name: /Empezar de cero/ }));
    expect(screen.getByRole('radio', { name: /Empezar de cero/ })).toBeChecked();
  });
});

describe('JobPostingIntakePage — slug neutro', () => {
  it('muestra la base neutra como ejemplo y la ayuda dice que nunca lleva la empresa', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      suggestion: makeSuggestion({ suggestedSlugBase: 'tech-lead-java' }),
    });
    const input = await screen.findByLabelText('Slug (opcional)');
    expect(input).toHaveAttribute('placeholder', 'tech-lead-java');
    expect(screen.getByText(/Nunca lleva el nombre de la empresa\./)).toBeInTheDocument();
    expect(screen.queryByText(/Este slug nombra a la empresa/)).toBeNull();
  });

  it('avisa, sin bloquear, si el slug escrito nombra a la empresa', async () => {
    const user = userEvent.setup();
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1');
    const input = await screen.findByLabelText('Slug (opcional)');
    await user.type(input, 'acme-tech-lead');
    const warning = await screen.findByText(
      'Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.',
    );
    expect(input.getAttribute('aria-describedby')).toContain(warning.id);
    expect(screen.getByRole('button', { name: 'Crear borrador' })).toBeEnabled();
    await user.clear(input);
    expect(screen.queryByText(/Este slug nombra a la empresa/)).toBeNull();
  });
});

describe('JobPostingIntakePage — perfiles creados desde la vacante', () => {
  const created = (overrides: Partial<AdminCuratedProfile>) =>
    makeAdminCuratedProfile({ sourceJobPostingId: 'jp-1', visibility: 'PRIVATE', ...overrides });
  const profilesHandler = (profiles: AdminCuratedProfile[]) =>
    http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(profiles));

  it('lista los perfiles del más reciente al más antiguo con enlace a su ficha', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [
        profilesHandler([
          created({
            id: 'cp-old',
            slug: 'viejo',
            title: { es: 'Borrador viejo', en: 'Old' },
            createdAt: '2026-12-01T10:00:00.000Z',
          }),
          created({
            id: 'cp-new',
            slug: 'nuevo',
            title: { es: 'Borrador nuevo', en: 'New' },
            createdAt: '2026-12-02T10:00:00.000Z',
          }),
          makeAdminCuratedProfile({ id: 'cp-otro', sourceJobPostingId: 'jp-2' }),
        ]),
      ],
    });
    expect(
      await screen.findByRole('heading', { name: 'Perfiles creados desde esta vacante' }),
    ).toBeInTheDocument();
    const links = (await screen.findAllByRole('link', { name: /Borrador (nuevo|viejo)/ })).map(
      (link) => [link.textContent, link.getAttribute('href')],
    );
    expect(links).toEqual([
      ['Borrador nuevo', '/admin/perfiles/cp-new'],
      ['Borrador viejo', '/admin/perfiles/cp-old'],
    ]);
  });

  it('Registrar postulación lleva el perfil no archivado más reciente', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [
        profilesHandler([
          created({ id: 'cp-old', createdAt: '2026-12-01T10:00:00.000Z' }),
          created({
            id: 'cp-new',
            createdAt: '2026-12-02T10:00:00.000Z',
            archivedAt: '2026-12-03T10:00:00.000Z',
          }),
        ]),
      ],
    });
    await screen.findByRole('heading', { name: 'Perfiles creados desde esta vacante' });
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Registrar postulación' })).toHaveAttribute(
        'href',
        '/admin/postulaciones?nueva=1&vacante=jp-1&perfil=cp-old',
      ),
    );
    expect(screen.getByText('Archivado')).toBeInTheDocument();
  });

  it('con solo archivados figuran con «Archivado» y el enlace lleva solo la vacante', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1', {
      extra: [profilesHandler([created({ id: 'cp-a', archivedAt: '2026-12-03T10:00:00.000Z' })])],
    });
    await screen.findByRole('heading', { name: 'Perfiles creados desde esta vacante' });
    expect(screen.getByRole('link', { name: 'Registrar postulación' })).toHaveAttribute(
      'href',
      '/admin/postulaciones?nueva=1&vacante=jp-1',
    );
  });

  it('sin perfiles creados el bloque no aparece', async () => {
    await openPage('/admin/perfiles/desde-vacante?vacante=jp-1');
    await screen.findByRole('heading', { name: 'Senior Platform Engineer', level: 2 });
    expect(
      screen.queryByRole('heading', { name: 'Perfiles creados desde esta vacante' }),
    ).toBeNull();
  });
});
