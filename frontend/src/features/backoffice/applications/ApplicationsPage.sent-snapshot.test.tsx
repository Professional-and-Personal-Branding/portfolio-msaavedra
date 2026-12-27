import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeApplication } from '@/test/fixtures/applications';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import type { SentSnapshot } from '../shared/admin-types';

// change `add-sent-profile-snapshot`: versión enviada en el diálogo, el menú de la fila y su propio diálogo.

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const WAIT = { timeout: 5000 };
const PROFILE = 'cp-1';
const TAKEN = '2027-01-12T09:30:00.000Z';
const SNAPSHOT = { takenAt: TAKEN, purgedAt: null };

const sentBody = (over: Partial<SentSnapshot> = {}): SentSnapshot => ({
  takenAt: TAKEN,
  locale: 'en',
  sentSlug: 'ejemplo-backend',
  profile: { id: PROFILE, slug: 'ejemplo-backend' },
  document: { basics: { name: 'Ada', label: 'Backend engineer' } },
  diff: { comparedAt: '2027-02-01T10:00:00.000Z', unchanged: true, sections: [] },
  profileGone: false,
  ...over,
});

interface Patch {
  id: string;
  body: Record<string, unknown>;
}

async function openPage(
  data = [makeApplication()],
  extra: Parameters<typeof server.use> = [],
): Promise<{ patches: Patch[]; sentRequests: string[] }> {
  const patches: Patch[] = [];
  const sentRequests: string[] = [];
  server.use(
    ...extra,
    http.get(`${API}/admin/applications`, () => HttpResponse.json(data)),
    http.patch(`${API}/admin/applications/:id`, async ({ request, params }) => {
      patches.push({ id: String(params.id), body: (await request.json()) as Patch['body'] });
      return HttpResponse.json(makeApplication({ status: 'APPLIED' }));
    }),
    http.get(`${API}/admin/applications/:id/sent-snapshot`, ({ params }) => {
      sentRequests.push(String(params.id));
      return HttpResponse.json(sentBody());
    }),
    ...adminHandlers,
  );
  renderWithProviders(<AppRouter />, { route: '/admin/postulaciones' });
  await screen.findByRole('heading', { name: 'Postulaciones' });
  return { patches, sentRequests };
}

async function openEdit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Editar Globex' }));
  return screen.findByRole('dialog', { name: 'Editar postulación' });
}

describe('Versión enviada en el diálogo de edición', () => {
  it('Elegir el idioma: Postulada, English y guardar manda sentLocale', async () => {
    const user = userEvent.setup();
    const { patches } = await openPage([
      makeApplication({ id: 'a1', status: 'DRAFT', curatedProfileId: PROFILE }),
    ]);
    const dialog = await openEdit(user);
    await user.selectOptions(within(dialog).getByLabelText('Estado'), 'APPLIED');
    expect(
      within(dialog).getByText(
        'Guardamos una copia del perfil tal como está ahora, para comparar después.',
      ),
    ).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText('Idioma de lo enviado'), 'en');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(patches).toHaveLength(1), WAIT);
    expect(patches[0]?.body).toMatchObject({ status: 'APPLIED', sentLocale: 'en' });
  });

  it('Automático no manda sentLocale', async () => {
    const user = userEvent.setup();
    const { patches } = await openPage([
      makeApplication({ id: 'a1', status: 'DRAFT', curatedProfileId: PROFILE }),
    ]);
    const dialog = await openEdit(user);
    await user.selectOptions(within(dialog).getByLabelText('Estado'), 'APPLIED');
    expect(within(dialog).getByLabelText('Idioma de lo enviado')).toHaveValue('');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(patches).toHaveLength(1), WAIT);
    expect(patches[0]?.body).not.toHaveProperty('sentLocale');
  });

  it('Sin perfil: avisa que no se guarda y no hay selector de idioma', async () => {
    const user = userEvent.setup();
    await openPage([makeApplication({ id: 'a1', status: 'DRAFT', curatedProfileId: null })]);
    const dialog = await openEdit(user);
    await user.selectOptions(within(dialog).getByLabelText('Estado'), 'APPLIED');
    expect(
      within(dialog).getByText('Sin perfil vinculado no se guarda la versión enviada.'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Idioma de lo enviado')).toBeNull();
  });

  it('Reapertura con versión vigente: avisa que se conserva y no ofrece idioma', async () => {
    const user = userEvent.setup();
    await openPage([
      makeApplication({
        id: 'a1',
        status: 'REJECTED',
        curatedProfileId: PROFILE,
        sentSnapshot: SNAPSHOT,
      }),
    ]);
    const dialog = await openEdit(user);
    await user.selectOptions(within(dialog).getByLabelText('Estado'), 'APPLIED');
    expect(within(dialog).getByText(/^Se conserva la versión enviada el /)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Idioma de lo enviado')).toBeNull();
  });

  it('Con versión vigente muestra la fecha y Ver qué cambió abre el diálogo', async () => {
    const user = userEvent.setup();
    const { sentRequests } = await openPage([
      makeApplication({ id: 'a1', curatedProfileId: PROFILE, sentSnapshot: SNAPSHOT }),
    ]);
    const dialog = await openEdit(user);
    expect(within(dialog).getByText(/^Versión enviada el \d{2}\/\d{2}\/\d{4}$/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Ver qué cambió' }));

    const sent = await screen.findByRole('dialog', { name: 'Versión enviada — Globex' });
    expect(
      await within(sent).findByText('No cambió nada desde que lo enviaste.', {}, WAIT),
    ).toBeInTheDocument();
    expect(sentRequests).toEqual(['a1']);
  });

  it('Purgada: muestra el aviso y no hay Ver qué cambió', async () => {
    const user = userEvent.setup();
    await openPage([
      makeApplication({
        id: 'a1',
        status: 'REJECTED',
        curatedProfileId: PROFILE,
        sentSnapshot: { takenAt: TAKEN, purgedAt: '2027-07-20T10:00:00.000Z' },
      }),
    ]);
    const dialog = await openEdit(user);
    expect(
      within(dialog).getByText(
        /^La versión enviada se purgó el \d{2}\/\d{2}\/\d{4}, 180 días después de cerrar la postulación\.$/,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Ver qué cambió' })).toBeNull();
  });

  it('Postulada sin versión avisa que no tenía perfil', async () => {
    const user = userEvent.setup();
    await openPage([makeApplication({ id: 'a1', status: 'APPLIED', curatedProfileId: null })]);
    const dialog = await openEdit(user);
    expect(
      within(dialog).getByText(
        'Sin versión enviada: la postulación no tenía un perfil vinculado al pasar a Postulada.',
      ),
    ).toBeInTheDocument();
  });
});

describe('Menú de la fila', () => {
  it('con versión vigente ofrece Ver versión enviada y abre el diálogo', async () => {
    const user = userEvent.setup();
    await openPage([makeApplication({ id: 'a1', sentSnapshot: SNAPSHOT })]);
    await user.click(await screen.findByRole('button', { name: 'Seguimiento de Globex' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Ver versión enviada' }));
    expect(await screen.findByRole('dialog', { name: 'Versión enviada — Globex' })).toBeInTheDocument();
  });

  it('sin versión, o purgada, no la ofrece', async () => {
    const user = userEvent.setup();
    await openPage([
      makeApplication({ id: 'a1', company: 'Sin Versión' }),
      makeApplication({
        id: 'a2',
        company: 'Purgada',
        sentSnapshot: { takenAt: TAKEN, purgedAt: '2027-07-20T10:00:00.000Z' },
      }),
    ]);
    for (const company of ['Sin Versión', 'Purgada']) {
      await user.click(await screen.findByRole('button', { name: `Seguimiento de ${company}` }));
      await screen.findByRole('menuitem', { name: 'En 3 días' });
      expect(screen.queryByRole('menuitem', { name: 'Ver versión enviada' })).toBeNull();
      await user.keyboard('{Escape}');
    }
  });
});

describe('Diálogo Versión enviada', () => {
  async function openSent(
    user: ReturnType<typeof userEvent.setup>,
    body: SentSnapshot,
    handler?: Parameters<typeof http.get>[1],
  ) {
    const extra = [
      http.get(
        `${API}/admin/applications/:id/sent-snapshot`,
        handler ?? (() => HttpResponse.json(body)),
      ),
    ];
    await openPage([makeApplication({ id: 'a1', sentSnapshot: SNAPSHOT })], extra);
    await user.click(await screen.findByRole('button', { name: 'Seguimiento de Globex' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Ver versión enviada' }));
    return screen.findByRole('dialog', { name: 'Versión enviada — Globex' });
  }

  it('Cambios listados por sección, con los campos en el lenguaje del panel', async () => {
    const user = userEvent.setup();
    const dialog = await openSent(
      user,
      sentBody({
        diff: {
          comparedAt: '2027-02-01T10:00:00.000Z',
          unchanged: false,
          sections: [
            {
              section: 'basics',
              added: [],
              removed: [],
              changed: [{ item: 'basics', fields: ['label'] }],
            },
            {
              section: 'work',
              added: [],
              removed: ['Acme — Tech Lead'],
              changed: [{ item: 'Globex — Dev', fields: ['highlights'] }],
            },
          ],
        },
      }),
    );
    expect(await within(dialog).findByRole('heading', { name: 'Encabezado' }, WAIT)).toBeInTheDocument();
    expect(within(dialog).getByText('Cambió: titular')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Experiencia' })).toBeInTheDocument();
    expect(within(dialog).getByText('Quitado: Acme — Tech Lead')).toBeInTheDocument();
    expect(within(dialog).getByText('Cambió: Globex — Dev (logros)')).toBeInTheDocument();
    expect(within(dialog).getByText(/Enviada el \d{2}\/\d{2}\/\d{4} · English · perfil \/ejemplo-backend/)).toBeInTheDocument();
  });

  it('Sin cambios', async () => {
    const user = userEvent.setup();
    const dialog = await openSent(user, sentBody());
    expect(
      await within(dialog).findByText('No cambió nada desde que lo enviaste.', {}, WAIT),
    ).toBeInTheDocument();
  });

  it('Perfil borrado: avisa y la descarga sigue disponible', async () => {
    const user = userEvent.setup();
    const dialog = await openSent(user, sentBody({ diff: null, profileGone: true, profile: null }));
    expect(
      await within(dialog).findByText(
        'El perfil ya no existe: solo se puede ver lo enviado.',
        {},
        WAIT,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Descargar lo enviado' })).toBeEnabled();
  });

  it('Descarga: el nombre del archivo y el documento, sin otra petición', async () => {
    const user = userEvent.setup();
    const created: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: vi.fn((blob: Blob) => {
        created.push(blob);
        return 'blob:fake';
      }),
      revokeObjectURL: vi.fn(),
    });
    let downloaded = '';
    const original = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = original(tag);
      if (tag === 'a') {
        Object.defineProperty(element, 'download', {
          set: (value: string) => {
            downloaded = value;
          },
          get: () => downloaded,
        });
      }
      return element;
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    let requests = 0;
    const body = sentBody();
    const dialog = await openSent(user, body, () => {
      requests += 1;
      return HttpResponse.json(body);
    });
    await user.click(
      await within(dialog).findByRole('button', { name: 'Descargar lo enviado' }, WAIT),
    );

    expect(downloaded).toBe('ejemplo-backend.en.enviado-2027-01-12.resume.json');
    expect(JSON.parse(await (created[0] as Blob).text())).toEqual(body.document);
    expect(requests).toBe(1);
  });

  it('Error: mensaje y Reintentar repite la petición', async () => {
    const user = userEvent.setup();
    let calls = 0;
    const dialog = await openSent(user, sentBody(), () => {
      calls += 1;
      return calls === 1
        ? HttpResponse.json({ message: 'boom' }, { status: 500 })
        : HttpResponse.json(sentBody());
    });
    expect(
      await within(dialog).findByText(
        'No se pudo cargar la versión enviada. Intentá de nuevo.',
        {},
        WAIT,
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Reintentar' }));
    expect(
      await within(dialog).findByText('No cambió nada desde que lo enviaste.', {}, WAIT),
    ).toBeInTheDocument();
    expect(calls).toBe(2);
  });
});
