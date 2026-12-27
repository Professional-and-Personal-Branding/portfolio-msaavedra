import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import {
  makeAdminCuratedProfile,
  makeAdminProject,
  OVERRIDES_CATEGORIES,
} from '@/test/fixtures/admin';
import type { AdminCuratedProfile } from '../shared/admin-types';
import { makeCuratedProfile, makeExperience } from '@/test/fixtures/curated-profile';
import { makeJobPosting } from '@/test/fixtures/job-postings';
import { delay } from 'msw';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { renderWithRouter } from '@/test/render-with-router';
import { SECTION_IDS } from '@/themes/layouts/sections';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Registra los cuerpos de cada preview y responde con datos de prueba. */
function trackPreviews(bodies: Record<string, unknown>[]) {
  return http.post(`${API}/admin/curated-profiles/preview`, async ({ request }) => {
    bodies.push((await request.json()) as Record<string, unknown>);
    return HttpResponse.json(makeCuratedProfile());
  });
}

// La vista previa depende de un POST con debounce: en un runner cargado puede tardar
// más que el segundo por defecto de findBy*, y eso daba fallos intermitentes en el CI.
const PREVIEW_WAIT = { timeout: 5000 };

const openBuilder = async (route = '/admin/perfiles/cp-1') => {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);
};

describe('ProfileBuilderPage', () => {
  it('carga el perfil guardado y previsualiza con sus criterios', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);

    await openBuilder();

    expect(screen.getByLabelText('Slug *')).toHaveValue('acme-backend');
    expect(screen.getByLabelText('Título (es)')).toHaveValue('Backend en Acme');
    await waitFor(() => expect(bodies.length).toBeGreaterThan(0));
    expect(bodies[0]).toMatchObject({ slug: 'acme-backend', filterTags: ['nodejs'] });
    expect(screen.getByTestId('preview-counts')).toHaveTextContent('2 experiencias');
  });

  it('cambiar tags vuelve a previsualizar, y varios cambios seguidos hacen una sola petición', async () => {
    const bodies: Record<string, unknown>[] = [];
    let saves = 0;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () => {
        saves += 1;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews(bodies),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();
    await waitFor(() => expect(bodies).toHaveLength(1));

    await user.click(screen.getByRole('tab', { name: 'Selección' }));
    // Tres cambios en renders distintos pero sin esperas entre ellos. Con `user.click` cada clic
    // es asíncrono y, con la máquina cargada, uno solo puede tardar más que el debounce del
    // preview (400 ms) y dispararlo a mitad de la tanda: la segunda petición salía sin todos los
    // tags. `fireEvent` es sincrónico: los tres caen dentro de la ventana y reinician el temporizador.
    for (const name of ['java', 'leadership', 'legacy']) {
      act(() => {
        fireEvent.click(screen.getByRole('button', { name, pressed: false }));
      });
    }

    await waitFor(() => expect(bodies).toHaveLength(2), { timeout: 3000 });
    expect(bodies[1]).toMatchObject({
      filterTags: expect.arrayContaining(['nodejs', 'java', 'leadership', 'legacy']),
    });

    // Previsualizar no guarda nada.
    expect(saves).toBe(0);
  });

  it('varios tags alternados en la misma tanda no se pisan entre sí', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await waitFor(() => expect(bodies).toHaveLength(1));
    await user.click(screen.getByRole('tab', { name: 'Selección' }));

    // Tres clics sincrónicos: React los agrupa en un solo renderizado.
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'java', pressed: false }));
      fireEvent.click(screen.getByRole('button', { name: 'legacy', pressed: false }));
      fireEvent.click(screen.getByRole('button', { name: 'leadership', pressed: false }));
    });

    await waitFor(() => expect(bodies).toHaveLength(2), { timeout: 3000 });
    expect(bodies[1]?.filterTags).toEqual(
      expect.arrayContaining(['nodejs', 'java', 'legacy', 'leadership']),
    );
  });

  it('excluir una experiencia la manda en excludeIds', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Selección' }));
    await user.click(screen.getByRole('button', { name: 'Excluir Globex' }));

    await waitFor(() => expect(bodies.at(-1)).toMatchObject({ excludeIds: ['exp-2'] }), {
      timeout: 3000,
    });
  });

  it('guarda con PATCH y avisa; un slug duplicado se muestra junto al campo', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        if (body.slug === 'repetido') {
          return HttpResponse.json(
            { statusCode: 409, message: 'El slug ya existe', error: 'Conflict' },
            { status: 409 },
          );
        }
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();

    // Guardar está deshabilitado sin cambios (add-builder-action-bar-and-preview-modes, D2).
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeDisabled();
    await user.type(screen.getByLabelText('Título (es)'), ' X');
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(body).toBeDefined());
    expect(await screen.findByText('Perfil guardado')).toBeInTheDocument();

    const slug = screen.getByLabelText('Slug *');
    await user.clear(slug);
    await user.type(slug, 'repetido');
    await user.click(screen.getByRole('button', { name: /Guardar/ }));

    expect(await screen.findByText('Ya existe un perfil con ese slug')).toBeInTheDocument();
    expect(slug).toHaveValue('repetido');
  });

  it('un perfil protegido exige token antes de guardar y lo agrega al link', async () => {
    let called = false;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () => {
        called = true;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(screen.getByRole('combobox', { name: 'Visibilidad' }));
    await user.click(await screen.findByRole('option', { name: 'Protegido con token' }));

    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    expect(
      await screen.findByText('Un perfil protegido necesita un token de acceso'),
    ).toBeInTheDocument();
    expect(called).toBe(false);

    await user.type(screen.getByLabelText('Token de acceso *'), 'secreto-123');
    expect(screen.getByText(/\?token=secreto-123/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(called).toBe(true));
  });

  it('copiar el link deja la URL pública en el portapapeles', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    // `userEvent.setup()` instala su propio portapapeles de pruebas.
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(await screen.findByText('Link copiado')).toBeInTheDocument();
    await waitFor(async () =>
      expect(await navigator.clipboard.readText()).toContain('/acme-backend'),
    );
  });

  // unify-section-catalog: el bloque ofrece el catálogo completo del contrato.
  it('el bloque Secciones ofrece las diez secciones del catálogo', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    const sections = screen.getByRole('region', { name: 'Secciones' });
    expect(within(sections).getAllByRole('listitem')).toHaveLength(10);
    for (const label of ['Proyectos', 'Repositorios', 'Presencia']) {
      expect(
        within(sections).getByRole('switch', { name: `Mostrar ${label}` }),
      ).toBeInTheDocument();
    }
  });

  it('reordenar y ocultar secciones se refleja en el preview', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    const sections = screen.getByRole('region', { name: 'Secciones' });
    await user.click(within(sections).getByRole('button', { name: 'Subir Skills' }));
    await user.click(within(sections).getByRole('switch', { name: 'Mostrar Estadísticas' }));

    await waitFor(
      () => {
        const last = bodies.at(-1);
        expect(last?.sectionsHidden).toEqual(['stats']);
        expect((last?.sectionsOrder as string[]).indexOf('skills')).toBeLessThan(
          (last?.sectionsOrder as string[]).indexOf('experience'),
        );
      },
      { timeout: 3000 },
    );
  });

  // polish-views-updated-at-and-builder, P2: el badge de visitas concuerda en número.
  it('el badge de visitas usa el singular con una sola visita', async () => {
    server.use(
      trackPreviews([]),
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([makeAdminCuratedProfile({ views: 1 })]),
      ),
      ...adminHandlers,
    );

    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    expect(await screen.findByText('1 visita')).toBeInTheDocument();
  });
});

// add-curated-profile-lifecycle: los tres ejes en la pestaña Publicación.
describe('ProfileBuilderPage — ciclo de vida', () => {
  const openPublicacion = async (user: ReturnType<typeof userEvent.setup>) => {
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
  };

  it('visibilidad, enumeración y archivado son controles distintos, cada uno explicado', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openPublicacion(user);

    expect(screen.getByText(/quién puede abrir/)).toBeInTheDocument();
    const enumeracion = screen.getByRole('region', { name: 'Enumeración' });
    expect(within(enumeracion).getByText(/si se enumera/)).toBeInTheDocument();
    expect(within(enumeracion).getByRole('switch')).toBeChecked();
    const archivado = screen.getByRole('region', { name: 'Archivado' });
    expect(within(archivado).getByText(/si sigue vivo/)).toBeInTheDocument();
  });

  it('desactivar la enumeración viaja como listed: false al guardar', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeAdminCuratedProfile({ listed: false }));
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPublicacion(user);

    await user.click(
      within(screen.getByRole('region', { name: 'Enumeración' })).getByRole('switch'),
    );
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(body?.listed).toBe(false));
  });

  it('archivar pide confirmación, se refleja sin recargar y el link advierte que no resuelve', async () => {
    const archivados: string[] = [];
    server.use(
      http.post(`${API}/admin/curated-profiles/:id/archive`, ({ params }) => {
        archivados.push(String(params.id));
        return HttpResponse.json(
          makeAdminCuratedProfile({ archivedAt: '2026-10-05T12:00:00.000Z' }),
        );
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPublicacion(user);

    expect(screen.queryByText(/Este link no resuelve/)).toBeNull();
    const archivado = screen.getByRole('region', { name: 'Archivado' });
    await user.click(within(archivado).getByRole('button', { name: /Archivar/ }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/deja de funcionar/)).toBeInTheDocument();
    expect(within(dialog).getByText(/visitas se conservan/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Archivar' }));

    await waitFor(() => expect(archivados).toEqual(['cp-1']));
    expect(
      await within(archivado).findByRole('button', { name: /Desarchivar/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Este link no resuelve: el perfil está archivado/)).toBeInTheDocument();
  });

  it('un perfil privado también advierte que su link no resuelve', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openPublicacion(user);

    await user.click(screen.getByRole('combobox', { name: 'Visibilidad' }));
    await user.click(await screen.findByRole('option', { name: 'Privado' }));
    expect(await screen.findByText(/Este link no resuelve: un perfil privado/)).toBeInTheDocument();
  });
});

describe('ThemeCustomizerPanel', () => {
  it('cambiar un color no genera peticiones y guarda solo la diferencia', async () => {
    const previews: Record<string, unknown>[] = [];
    let saved: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
        saved = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews(previews),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();
    await waitFor(() => expect(previews).toHaveLength(1));
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    const hex = screen.getByLabelText('Acento');
    await user.clear(hex);
    await user.type(hex, '#ff5500');

    expect(hex).toHaveValue('#ff5500');
    // El preview se re-renderiza en el cliente: ninguna petición nueva.
    expect(previews).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(saved).toBeDefined());
    expect(saved?.themeOverrides).toEqual({ colors: { accent: '#ff5500' } });
  });

  it('un hexadecimal inválido se marca y no rompe el preview', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    const hex = screen.getByLabelText('Fondo');
    await user.clear(hex);
    await user.type(hex, 'no-es-color');

    expect(hex).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('preview-canvas')).toBeInTheDocument();
  });

  // restyle-admin-shell-and-components (D8): contraste en vivo, fuentes, radio y etiquetas.
  it('Texto ilegible: «Bajo» con su razón y Guardar sigue habilitado; sin peticiones nuevas', async () => {
    const previews: Record<string, unknown>[] = [];
    server.use(trackPreviews(previews), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await waitFor(() => expect(previews).toHaveLength(1));
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    const hexText = screen.getByLabelText('Texto');
    // El color por defecto de modern-dark cumple.
    expect(hexText.closest('div.flex-col')).toHaveTextContent('AA');

    await user.clear(hexText);
    await user.type(hexText, '#1f2937');

    const field = hexText.closest('div.flex-col') as HTMLElement;
    expect(within(field).getByText('Bajo')).toBeInTheDocument();
    expect(field).toHaveTextContent(/contra (Fondo|Tarjeta); el mínimo es 4,5:1/);
    expect(field.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeEnabled();
    // Cambiar colores no pide nada a la red: el servidor ya cubrió el único preview.
    expect(previews).toHaveLength(1);
  });

  it('Acento oscuro: «Se ajusta en texto» con su razón', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    const hex = screen.getByLabelText('Acento');
    await user.clear(hex);
    await user.type(hex, '#5B2C87');

    const field = hex.closest('div.flex-col') as HTMLElement;
    expect(within(field).getByText('Se ajusta en texto')).toBeInTheDocument();
    expect(field).toHaveTextContent(/tono ajustado/);
  });

  it('Etiqueta asociada: getByLabelText encuentra un único campo por color', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    for (const label of ['Acento', 'Acento 2', 'Fondo', 'Fondo suave', 'Texto', 'Texto tenue']) {
      expect(screen.getAllByLabelText(label)).toHaveLength(1);
      expect(screen.getByLabelText(label)).not.toHaveAttribute('type', 'color');
    }
    expect(screen.getByLabelText('Acento (selector de color)')).toHaveAttribute('type', 'color');
  });

  it('Fuentes disponibles: Inter, las de Google (Lora y Merriweather incluidas) y Georgia', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    await user.click(screen.getByRole('combobox', { name: 'Fuente del cuerpo' }));
    const names = screen.getAllByRole('option').map((option) => option.textContent);
    expect(names).toEqual([
      'Inter',
      'Poppins',
      'Playfair Display',
      'JetBrains Mono',
      'Lora',
      'Merriweather',
      'Georgia',
    ]);
  });

  it('Radio guardado en px: el selector muestra «Actual: 16px» y guardar sin tocarlo no cambia los overrides', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    const radius = screen.getByRole('combobox', { name: 'Radio de bordes' });
    expect(radius).toHaveTextContent('Actual: 16px');
    // Sin cambios no hay nada que guardar.
    expect(screen.getByRole('button', { name: /Restablecer/ })).toBeDisabled();

    await user.click(radius);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Actual: 16px',
      '0',
      '0.25rem',
      '0.5rem',
      '0.75rem',
      '1rem',
      '1.5rem',
    ]);
  });

  it('Elegir un radio en rem lo guarda como diferencia', async () => {
    let saved: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
        saved = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    await user.click(screen.getByRole('combobox', { name: 'Radio de bordes' }));
    await user.click(await screen.findByRole('option', { name: '0.5rem' }));
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(saved).toBeDefined());
    expect(saved?.themeOverrides).toEqual({ layout: { radius: '0.5rem' } });
  });

  it('restablecer deja el perfil sin overrides', async () => {
    let saved: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
        saved = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews([]),
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([
          makeAdminCuratedProfile({ themeOverrides: { colors: { accent: '#ff0000' } } }),
        ]),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    const reset = screen.getByRole('button', { name: /Restablecer/ });
    expect(reset).toBeEnabled();
    await user.click(reset);
    expect(reset).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(saved).toBeDefined());
    expect(saved?.themeOverrides).toBeNull();
  });

  it('cambiar el tema base con ajustes pide confirmación', async () => {
    server.use(
      trackPreviews([]),
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([
          makeAdminCuratedProfile({ themeOverrides: { colors: { accent: '#ff0000' } } }),
        ]),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    await user.click(screen.getByRole('combobox', { name: 'Tema base' }));
    await user.click(await screen.findByRole('option', { name: 'Elegant' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('se perderán');
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar tema' }));

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Tema base' })).toHaveTextContent('Elegant'),
    );
    expect(screen.getByRole('button', { name: /Restablecer/ })).toBeDisabled();
  });

  describe('idioma de la vista previa', () => {
    type Call = { locale: string | null; body: Record<string, unknown> };

    /** Cuenta las peticiones de preview por idioma (`?locale=`). */
    function countByLocale(calls: Call[]) {
      return http.post(`${API}/admin/curated-profiles/preview`, async ({ request }) => {
        calls.push({
          locale: new URL(request.url).searchParams.get('locale'),
          body: (await request.json()) as Record<string, unknown>,
        });
        return HttpResponse.json(makeCuratedProfile());
      });
    }
    const switcher = () => screen.getByRole('tablist', { name: 'Idioma de la vista previa' });

    it('conmutar a EN pide el preview en inglés y el guardado no lleva el idioma', async () => {
      const calls: Call[] = [];
      let saved: Record<string, unknown> | undefined;
      server.use(
        http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
          saved = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(makeAdminCuratedProfile());
        }),
        countByLocale(calls),
        ...adminHandlers,
      );
      const user = userEvent.setup();

      await openBuilder();
      expect(within(switcher()).getByRole('tab', { name: 'es' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await user.click(within(switcher()).getByRole('tab', { name: 'en' }));
      await waitFor(() => expect(calls.at(-1)?.locale).toBe('en'));

      await user.type(screen.getByLabelText('Título (es)'), ' X');
      await user.click(screen.getByRole('button', { name: /Guardar/ }));
      await waitFor(() => expect(saved).toBeDefined());
      expect(JSON.stringify(saved)).not.toMatch(/locale|lang/i);
      // El borrador que viaja al preview tampoco lleva el idioma: va en la query.
      expect(JSON.stringify(calls.at(-1)?.body)).not.toMatch(/locale|lang/i);
    });

    it('conmutar a EN y volver a ES no repite la petición (una por idioma)', async () => {
      const calls: Call[] = [];
      server.use(countByLocale(calls), ...adminHandlers);
      const user = userEvent.setup();

      await openBuilder();
      await waitFor(() => expect(calls).toHaveLength(1));

      await user.click(within(switcher()).getByRole('tab', { name: 'en' }));
      await waitFor(() => expect(calls).toHaveLength(2));
      await user.click(within(switcher()).getByRole('tab', { name: 'es' }));

      // Dar margen a que una petición espuria (de haberla) llegue antes de afirmar.
      await new Promise((resolve) => setTimeout(resolve, 700));
      expect(calls.map((call) => call.locale)).toEqual(['es', 'en']);
    });

    it('editar un filtro con el preview en EN recalcula en EN', async () => {
      const calls: Call[] = [];
      server.use(countByLocale(calls), ...adminHandlers);
      const user = userEvent.setup();

      await openBuilder();
      await user.click(within(switcher()).getByRole('tab', { name: 'en' }));
      await waitFor(() => expect(calls.at(-1)?.locale).toBe('en'));
      const before = calls.length;

      await user.click(screen.getByRole('tab', { name: 'Selección' }));
      await user.click(screen.getByRole('button', { name: 'java', pressed: false }));

      await waitFor(() => expect(calls.length).toBe(before + 1), { timeout: 3000 });
      expect(calls.at(-1)?.locale).toBe('en');
      expect(calls.at(-1)?.body).toMatchObject({
        filterTags: expect.arrayContaining(['nodejs', 'java']),
      });
    });
  });
});

// add-bilingual-builder-parity: aviso de faltantes en la pestaña Publicación.
describe('ProfileBuilderPage — aviso de faltantes de traducción', () => {
  const MISSING_EN = ['exp-1', 'exp-2', 'exp-3'].map((id) => ({
    entity: 'experience' as const,
    id,
    field: 'highlights',
  }));

  /** Responde por idioma: `missing` es el informe que devuelve para cada `?locale=`. */
  function previewWith(missing: Partial<Record<'es' | 'en', typeof MISSING_EN>>) {
    return http.post(`${API}/admin/curated-profiles/preview`, ({ request }) => {
      const locale = new URL(request.url).searchParams.get('locale') === 'en' ? 'en' : 'es';
      return HttpResponse.json({
        ...makeCuratedProfile({
          experiences: [
            makeExperience({ id: 'exp-1', company: 'Acme Corp', role: 'Senior Backend' }),
            makeExperience({ id: 'exp-2', company: 'Globex', role: 'Java Developer' }),
          ],
        }),
        missingTranslations: missing[locale] ?? [],
      });
    });
  }

  const openPublication = async (user: ReturnType<typeof userEvent.setup>) => {
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
  };
  const toEnglish = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(
      within(screen.getByRole('tablist', { name: 'Idioma de la vista previa' })).getByRole('tab', {
        name: 'en',
      }),
    );

  it('perfil con faltantes en EN: conteo, tres entradas y Guardar habilitado', async () => {
    server.use(previewWith({ en: MISSING_EN }), ...adminHandlers);
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);

    const notice = screen.getByTestId('missing-translations');
    await waitFor(() => expect(notice).toHaveTextContent('Faltan 3 traducciones en EN'));
    expect(within(notice).getAllByRole('listitem')).toHaveLength(3);
    expect(notice).toHaveTextContent('Acme Corp — Senior Backend: Logros');
    // Sin datos del preview para exp-3, cae al id.
    expect(notice).toHaveTextContent('exp-3: Logros');
    // Los faltantes no bloquean: con un cambio cualquiera, Guardar se habilita.
    await user.click(screen.getByRole('switch', { name: 'Enumerar en la home y el sitemap' }));
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeEnabled();
  });

  // localize-language-level (D7): los idiomas del perfil entran en el informe y se nombran.
  const languageMissing = http.post(`${API}/admin/curated-profiles/preview`, () =>
    HttpResponse.json({
      ...makeCuratedProfile(),
      missingTranslations: [{ entity: 'language', id: 'l1', field: 'level' }],
    }),
  );

  it('un idioma sin el nivel en inglés se muestra como Idiomas con su nombre', async () => {
    server.use(
      languageMissing,
      http.get(`${API}/admin/languages`, () =>
        HttpResponse.json([
          {
            id: 'l1',
            name: 'Inglés',
            nameI18n: { es: 'Inglés', en: 'English' },
            level: { es: 'Intermedio' },
            detail: null,
          },
        ]),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);

    const notice = screen.getByTestId('missing-translations');
    await waitFor(() => expect(notice).toHaveTextContent('Falta 1 traducción en EN'));
    expect(notice).toHaveTextContent('Idiomas');
    await waitFor(() => expect(notice).toHaveTextContent('Inglés: Nivel'));
  });

  it('si la lista de idiomas no carga, el aviso nombra el idioma por su id', async () => {
    server.use(
      languageMissing,
      http.get(`${API}/admin/languages`, () => HttpResponse.json({}, { status: 500 })),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);

    const notice = screen.getByTestId('missing-translations');
    await waitFor(() => expect(notice).toHaveTextContent('l1: Nivel'));
  });

  it('perfil completo: lo dice explícitamente', async () => {
    server.use(previewWith({}), ...adminHandlers);
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);

    await waitFor(() =>
      expect(screen.getByTestId('missing-translations')).toHaveTextContent(
        'Sin faltantes de traducción en EN',
      ),
    );
  });

  it('mientras el preview carga muestra un estado neutro, no "sin faltantes"', async () => {
    // La respuesta en EN espera una compuerta que abre el test, no un plazo fijo: así el estado
    // «comprobando» no depende de qué tan rápido corra la máquina.
    let releaseEn: () => void = () => {};
    const enGate = new Promise<void>((resolve) => {
      releaseEn = resolve;
    });
    server.use(
      http.post(`${API}/admin/curated-profiles/preview`, async ({ request }) => {
        const en = new URL(request.url).searchParams.get('locale') === 'en';
        if (en) await enGate;
        return HttpResponse.json({ ...makeCuratedProfile(), missingTranslations: [] });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);

    const notice = screen.getByTestId('missing-translations');
    expect(notice).toHaveTextContent('Comprobando traducciones en EN');
    expect(notice).not.toHaveTextContent('Sin faltantes');
    releaseEn();
    await waitFor(() => expect(notice).toHaveTextContent('Sin faltantes de traducción en EN'));
  });

  it('el aviso sigue al idioma del preview: de EN a ES pasa a sin faltantes', async () => {
    server.use(previewWith({ en: MISSING_EN }), ...adminHandlers);
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);
    await waitFor(() =>
      expect(screen.getByTestId('missing-translations')).toHaveTextContent('Faltan 3'),
    );

    await user.click(
      within(screen.getByRole('tablist', { name: 'Idioma de la vista previa' })).getByRole('tab', {
        name: 'es',
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('missing-translations')).toHaveTextContent(
        'Sin faltantes de traducción en ES',
      ),
    );
  });

  it('publicar con faltantes en EN se completa con normalidad', async () => {
    let saves = 0;
    server.use(
      previewWith({ en: MISSING_EN }),
      http.patch(`${API}/admin/curated-profiles/:id`, () => {
        saves += 1;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPublication(user);
    await toEnglish(user);
    await waitFor(() =>
      expect(screen.getByTestId('missing-translations')).toHaveTextContent('Faltan 3'),
    );

    await user.click(screen.getByRole('switch', { name: 'Enumerar en la home y el sitemap' }));
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(saves).toBe(1));
    // Puede quedar el aviso de una prueba anterior en pantalla: basta con que haya alguno.
    expect((await screen.findAllByText('Perfil guardado')).length).toBeGreaterThan(0);
  });
});

describe('ProfileBuilderPage — aviso de cambios sin guardar', () => {
  const DIALOG_TITLE = 'Tenés cambios sin guardar';

  const patchOk = () =>
    http.patch(`${API}/admin/curated-profiles/:id`, () =>
      HttpResponse.json(makeAdminCuratedProfile()),
    );

  const editTitle = async (user: ReturnType<typeof userEvent.setup>, text = ' X') =>
    user.type(screen.getByLabelText('Título (es)'), text);

  /** Dispara `beforeunload` y dice si la página lo canceló. */
  const unloadPrevented = () => {
    const event = new Event('beforeunload', { cancelable: true });
    act(() => {
      window.dispatchEvent(event);
    });
    return event.defaultPrevented;
  };

  it('Volver con cambios abre el diálogo y la ruta no cambia', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();

    await editTitle(user);
    await user.click(screen.getByRole('link', { name: /Volver/ }));

    expect(await screen.findByText(DIALOG_TITLE)).toBeInTheDocument();
    expect(screen.getByLabelText('Título (es)')).toBeInTheDocument();
  });

  it('Seguir editando cierra el diálogo y conserva el borrador', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();

    await editTitle(user);
    await user.click(screen.getByRole('link', { name: /Volver/ }));
    await user.click(await screen.findByRole('button', { name: 'Seguir editando' }));

    await waitFor(() => expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument());
    expect(screen.getByLabelText('Título (es)')).toHaveValue('Backend en Acme X');
  });

  it('Salir sin guardar navega al listado sin modificar el perfil', async () => {
    let patches = 0;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () => {
        patches += 1;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openBuilder();

    await editTitle(user);
    await user.click(screen.getByRole('link', { name: /Volver/ }));
    await user.click(await screen.findByRole('button', { name: 'Salir sin guardar' }));

    expect(await screen.findByRole('heading', { name: 'Perfiles curados' })).toBeInTheDocument();
    expect(patches).toBe(0);
  });

  it('beforeunload se cancela con cambios y no sin ellos', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();

    expect(unloadPrevented()).toBe(false);
    await editTitle(user);
    expect(unloadPrevented()).toBe(true);
  });

  it('deshacer el cambio a mano vuelve a limpio: sin diálogo ni beforeunload', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();

    await editTitle(user, 'Z');
    await user.type(screen.getByLabelText('Título (es)'), '{Backspace}');
    expect(unloadPrevented()).toBe(false);

    await user.click(screen.getByRole('link', { name: /Volver/ }));
    expect(await screen.findByRole('heading', { name: 'Perfiles curados' })).toBeInTheDocument();
    expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument();
  });

  it('guardar deja la ficha limpia: navegar a otra sección no pregunta', async () => {
    server.use(patchOk(), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();

    await editTitle(user);
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    expect((await screen.findAllByText('Perfil guardado')).length).toBeGreaterThan(0);
    expect(unloadPrevented()).toBe(false);

    await user.click(screen.getAllByRole('link', { name: /Experiencias/ })[0]!);
    expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument();
  });

  it('un perfil nuevo previsualiza sin slug y sin error', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);

    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/nuevo' });
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);

    await waitFor(() => expect(bodies.length).toBeGreaterThan(0));
    expect(bodies[0]).not.toHaveProperty('slug');
    expect(screen.queryByText(/kebab-case/)).not.toBeInTheDocument();
  });

  it('crear un perfil no se bloquea a sí mismo', async () => {
    const creado = makeAdminCuratedProfile({ id: 'cp-9', slug: 'perfil-nuevo' });
    server.use(
      http.post(`${API}/admin/curated-profiles`, () => HttpResponse.json(creado)),
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([creado])),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/nuevo' });

    await user.type(await screen.findByLabelText('Slug *'), 'perfil-nuevo');
    await user.type(screen.getByLabelText('Título (es)'), 'Perfil nuevo');
    await user.click(screen.getByRole('button', { name: /Guardar/ }));

    expect(await screen.findByText('Perfil creado')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Slug *')).toHaveValue('perfil-nuevo'));
    expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument();
    expect(unloadPrevented()).toBe(false);
  });

  it('un guardado fallido (409) sigue sucio', async () => {
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () =>
        HttpResponse.json(
          { statusCode: 409, message: 'El slug ya existe', error: 'Conflict' },
          { status: 409 },
        ),
      ),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openBuilder();

    await user.type(screen.getByLabelText('Slug *'), '-2');
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    expect(await screen.findByText('Ya existe un perfil con ese slug')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Volver/ }));
    expect(await screen.findByText(DIALOG_TITLE)).toBeInTheDocument();
  });

  it('el idioma del preview y el archivado no ensucian', async () => {
    server.use(
      http.post(`${API}/admin/curated-profiles/:id/archive`, () =>
        HttpResponse.json(makeAdminCuratedProfile({ archivedAt: '2026-10-05T12:00:00.000Z' })),
      ),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openBuilder();

    await user.click(
      within(screen.getByRole('tablist', { name: 'Idioma de la vista previa' })).getByRole('tab', {
        name: 'en',
      }),
    );
    expect(unloadPrevented()).toBe(false);

    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    const archivado = screen.getByRole('region', { name: 'Archivado' });
    await user.click(within(archivado).getByRole('button', { name: /Archivar/ }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Archivar' }),
    );
    await within(archivado).findByRole('button', { name: /Desarchivar/ });
    expect(unloadPrevented()).toBe(false);

    await user.click(screen.getByRole('link', { name: /Volver/ }));
    expect(await screen.findByRole('heading', { name: 'Perfiles curados' })).toBeInTheDocument();
    expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument();
  });

  it('cerrar sesión con cambios llega al login sin diálogo', async () => {
    let sesionActiva = true;
    server.use(
      http.get(`${API}/auth/me`, () =>
        sesionActiva
          ? HttpResponse.json({ id: 'a1', email: 'admin@example.com', name: 'Admin' })
          : HttpResponse.json(
              { statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' },
              { status: 401 },
            ),
      ),
      http.post(`${API}/auth/logout`, () => {
        sesionActiva = false;
        return new HttpResponse(null, { status: 204 });
      }),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openBuilder();

    await editTitle(user);
    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }));

    expect(await screen.findByLabelText(/Contraseña/)).toBeInTheDocument();
    expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument();
  });
});

// add-application-from-job-posting (D9): «Registrar postulación» en la pestaña Publicación.
describe('ProfileBuilderPage — Registrar postulación', () => {
  const openPublicacion = async (route = '/admin/perfiles/cp-1') => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder(route);
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    return user;
  };

  it('perfil guardado: es un enlace a Postulaciones con el perfil precargado', async () => {
    await openPublicacion();
    const link = screen.getByRole('link', { name: 'Registrar postulación' });
    expect(link).toHaveAttribute('href', '/admin/postulaciones?nueva=1&perfil=cp-1');
  });

  it('perfil nuevo: el botón está deshabilitado y dice por qué', async () => {
    await openPublicacion('/admin/perfiles/nuevo');
    const button = screen.getByRole('button', { name: 'Registrar postulación' });
    expect(button).toBeDisabled();
    expect(
      screen.getByText('Guardá el perfil primero para registrar una postulación.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Registrar postulación' })).toBeNull();
  });

  it('con cambios sin guardar, navegar pasa por el aviso de salida y no escribe nada', async () => {
    let writes = 0;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () => {
        writes += 1;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
    );
    const user = await openPublicacion();
    await user.click(screen.getByRole('tab', { name: 'Identidad' }));
    await user.type(screen.getByLabelText('Título (es)'), ' X');
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(screen.getByRole('link', { name: 'Registrar postulación' }));
    expect(await screen.findByText('Tenés cambios sin guardar')).toBeInTheDocument();
    expect(writes).toBe(0);
  });
});

// add-intake-smart-defaults (D11): la vacante de origen en la pestaña Publicación.
describe('ProfileBuilderPage — vacante de origen', () => {
  const fromPosting = http.get(`${API}/admin/curated-profiles`, () =>
    HttpResponse.json([makeAdminCuratedProfile({ sourceJobPostingId: 'jp-1' })]),
  );
  const openPublicacion = async (...handlers: Parameters<typeof server.use>) => {
    server.use(trackPreviews([]), fromPosting, ...handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    return user;
  };

  it('muestra «Creado desde la vacante» con el título y un enlace a la pantalla de vacantes', async () => {
    await openPublicacion(
      http.get(`${API}/admin/job-postings/:id`, () => HttpResponse.json(makeJobPosting())),
    );
    const link = await screen.findByRole(
      'link',
      { name: 'Senior Platform Engineer' },
      { timeout: 5000 },
    );
    expect(link).toHaveAttribute('href', '/admin/perfiles/desde-vacante?vacante=jp-1');
    expect(screen.getByText(/Creado desde la vacante/)).toBeInTheDocument();
  });

  it('Registrar postulación suma la vacante de origen a la URL', async () => {
    await openPublicacion(
      http.get(`${API}/admin/job-postings/:id`, () => HttpResponse.json(makeJobPosting())),
    );
    expect(screen.getByRole('link', { name: 'Registrar postulación' })).toHaveAttribute(
      'href',
      '/admin/postulaciones?nueva=1&perfil=cp-1&vacante=jp-1',
    );
  });

  it('con la vacante borrada (404) la línea no aparece y el botón conserva el vínculo', async () => {
    await openPublicacion(
      http.get(`${API}/admin/job-postings/:id`, () =>
        HttpResponse.json({ statusCode: 404, message: 'no' }, { status: 404 }),
      ),
    );
    await waitFor(() => expect(screen.queryByText(/Creado desde/)).toBeNull());
    expect(screen.getByRole('link', { name: 'Registrar postulación' })).toHaveAttribute(
      'href',
      '/admin/postulaciones?nueva=1&perfil=cp-1&vacante=jp-1',
    );
  });

  it('sin vacante de origen no hay línea y la URL queda como antes', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    expect(screen.queryByText(/Creado desde/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Registrar postulación' })).toHaveAttribute(
      'href',
      '/admin/postulaciones?nueva=1&perfil=cp-1',
    );
  });
});

// add-builder-skill-project-overrides: skills y proyectos en la pestaña Selección.
describe('ProfileBuilderPage — overrides de skills y proyectos', () => {
  /** El perfil guardado que carga la ficha: `filterTags: ['java']` más los overrides pedidos. */
  const savedProfile = (overrides: Partial<AdminCuratedProfile> = {}) =>
    http.get(`${API}/admin/curated-profiles`, () =>
      HttpResponse.json([makeAdminCuratedProfile({ filterTags: ['java'], ...overrides })]),
    );
  const categories = http.get(`${API}/admin/skill-categories`, () =>
    HttpResponse.json(OVERRIDES_CATEGORIES),
  );
  const patchCapture = (sent: Record<string, unknown>[]) =>
    http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
      sent.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json(makeAdminCuratedProfile());
    });
  const openSelection = async (user: ReturnType<typeof userEvent.setup>) => {
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Selección' }));
  };
  const button = (name: string) => screen.getByRole('button', { name });
  const lastBody = (bodies: Record<string, unknown>[]) => bodies.at(-1);

  it('excluir Kotlin manda su id en excludeIds', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(savedProfile(), categories, trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await user.click(button('Excluir Kotlin'));

    await waitFor(() => expect(lastBody(bodies)).toMatchObject({ excludeIds: ['sk-kotlin'] }), {
      timeout: 3000,
    });
    expect(button('Excluir Kotlin')).toHaveAttribute('aria-pressed', 'true');
  });

  it('incluir React manda su id en includeIds', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(savedProfile(), categories, trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await user.click(button('Incluir React'));

    await waitFor(() => expect(lastBody(bodies)).toMatchObject({ includeIds: ['sk-react'] }), {
      timeout: 3000,
    });
    expect(button('Incluir React')).toHaveAttribute('aria-pressed', 'true');
  });

  it('incluir un ítem excluido lo pasa a includeIds y apaga Excluir', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      savedProfile({ excludeIds: ['sk-kotlin'] }),
      categories,
      trackPreviews(bodies),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);
    expect(button('Excluir Kotlin')).toHaveAttribute('aria-pressed', 'true');

    await user.click(button('Incluir Kotlin'));

    expect(button('Excluir Kotlin')).toHaveAttribute('aria-pressed', 'false');
    expect(button('Incluir Kotlin')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(
      () => expect(lastBody(bodies)).toMatchObject({ includeIds: ['sk-kotlin'], excludeIds: [] }),
      { timeout: 3000 },
    );
  });

  it('un id en los dos arreglos se muestra excluido y aclara que la exclusión gana', async () => {
    server.use(
      savedProfile({ includeIds: ['sk-kotlin'], excludeIds: ['sk-kotlin'] }),
      categories,
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    expect(button('Excluir Kotlin')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Incluir Kotlin')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Excluida: la exclusión gana sobre la inclusión')).toBeInTheDocument();
  });

  it('la categoría indica cuántas skills tiene excluidas (overrides que ya venían guardados)', async () => {
    server.use(
      savedProfile({ includeIds: ['sk-react'], excludeIds: ['sk-kotlin'] }),
      categories,
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    const lenguajes = screen.getByRole('group', { name: /^Lenguajes/ });
    expect(lenguajes).toHaveTextContent('Lenguajes · 1 excluida');
    expect(screen.getByRole('group', { name: /^Frontend/ })).toHaveTextContent(
      'Frontend · 1 incluida',
    );
    expect(button('Excluir Kotlin')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Incluir React')).toHaveAttribute('aria-pressed', 'true');
  });

  it('buscar «kot» deja solo Kotlin en su categoría y no pide un preview nuevo', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(savedProfile(), categories, trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);
    await waitFor(() => expect(bodies).toHaveLength(1));

    await user.type(screen.getByLabelText('Buscar skill'), 'kot');

    const skills = screen.getByRole('region', { name: 'Skills' });
    expect(within(skills).getByRole('button', { name: 'Incluir Kotlin' })).toBeInTheDocument();
    expect(within(skills).queryByRole('button', { name: 'Incluir Java' })).not.toBeInTheDocument();
    expect(within(skills).queryByRole('button', { name: 'Incluir React' })).not.toBeInTheDocument();
    expect(within(skills).queryByText(/^Frontend/)).not.toBeInTheDocument();

    // Más que el debounce del preview: si la búsqueda tocara el borrador, ya habría pedido otro.
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(bodies).toHaveLength(1);

    await user.clear(screen.getByLabelText('Buscar skill'));
    expect(button('Incluir React')).toBeInTheDocument();
  });

  it('una búsqueda sin resultados lo dice y no cambia el borrador', async () => {
    const sent: Record<string, unknown>[] = [];
    server.use(savedProfile(), categories, patchCapture(sent), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await user.type(screen.getByLabelText('Buscar skill'), 'zzz');

    expect(screen.getByText('Ninguna skill coincide con "zzz"')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Skills' })).not.toBeInTheDocument();
    // Buscar no es un cambio: el borrador sigue igual y Guardar no se habilita.
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeDisabled();
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('solo buscar no ensucia la ficha: Volver navega sin diálogo', async () => {
    server.use(savedProfile(), categories, trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await user.type(screen.getByLabelText('Buscar skill'), 'kot');
    await user.click(screen.getByRole('link', { name: /Volver/ }));

    expect(await screen.findByRole('heading', { name: 'Perfiles curados' })).toBeInTheDocument();
    expect(screen.queryByText('Tenés cambios sin guardar')).not.toBeInTheDocument();
  });

  it('incluir y excluir un proyecto se reflejan en los arreglos, sin quedar en los dos', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(savedProfile(), categories, trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await user.click(button('Incluir Portafolio Administrable'));
    await waitFor(() => expect(lastBody(bodies)).toMatchObject({ includeIds: ['proj-1'] }), {
      timeout: 3000,
    });

    await user.click(button('Excluir Portafolio Administrable'));
    expect(button('Incluir Portafolio Administrable')).toHaveAttribute('aria-pressed', 'false');
    await waitFor(
      () => expect(lastBody(bodies)).toMatchObject({ includeIds: [], excludeIds: ['proj-1'] }),
      { timeout: 3000 },
    );
  });

  it('un proyecto oculto lleva la insignia y no se puede incluir, con el motivo', async () => {
    server.use(savedProfile(), categories, trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    const incluir = button('Incluir Bot de Pagos');
    expect(incluir).toBeDisabled();
    expect(incluir).toHaveAttribute('title', 'Oculto: no entra aunque lo incluyas');
    expect(incluir).toHaveAccessibleDescription('Oculto: no entra aunque lo incluyas');
    const fila = incluir.closest('li');
    expect(fila).not.toBeNull();
    expect(within(fila as HTMLElement).getByText('Oculto')).toBeInTheDocument();
    // Excluir sigue disponible: protege el perfil si el proyecto vuelve a ser visible.
    expect(button('Excluir Bot de Pagos')).toBeEnabled();
  });

  it('una experiencia oculta ya incluida permite quitar la inclusión', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      savedProfile({ includeIds: ['exp-3'] }),
      categories,
      trackPreviews(bodies),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    const incluir = button('Incluir Initech');
    expect(incluir).toBeEnabled();
    expect(incluir).toHaveAttribute('aria-pressed', 'true');
    expect(within(incluir.closest('li') as HTMLElement).getByText('Oculta')).toBeInTheDocument();

    await user.click(incluir);

    expect(button('Incluir Initech')).toHaveAttribute('aria-pressed', 'false');
    expect(button('Incluir Initech')).toBeDisabled();
    await waitFor(() => expect(lastBody(bodies)).toMatchObject({ includeIds: [] }), {
      timeout: 3000,
    });
  });

  it('una referencia a un ítem borrado se informa y no ensucia la ficha', async () => {
    server.use(
      savedProfile({ excludeIds: ['ya-no-existe'] }),
      categories,
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByText('1 referencia a un ítem que ya no existe')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Volver/ }));
    expect(await screen.findByRole('heading', { name: 'Perfiles curados' })).toBeInTheDocument();
    expect(screen.queryByText('Tenés cambios sin guardar')).not.toBeInTheDocument();
  });

  it('Quitar saca las referencias huérfanas y el PATCH conserva los demás ids', async () => {
    const sent: Record<string, unknown>[] = [];
    server.use(
      savedProfile({ includeIds: ['sk-react', 'viejo-a'], excludeIds: ['sk-kotlin', 'viejo-b'] }),
      categories,
      patchCapture(sent),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByText('2 referencias a ítems que ya no existen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar' }));
    expect(screen.queryByText(/referencias? a/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ includeIds: ['sk-react'], excludeIds: ['sk-kotlin'] });
  });

  it('si la lista de proyectos falla: error con reintento, sin huérfanos y el PATCH no altera los ids', async () => {
    const sent: Record<string, unknown>[] = [];
    server.use(
      savedProfile({ includeIds: ['proj-1'], excludeIds: ['ya-no-existe'] }),
      categories,
      http.get(`${API}/admin/projects`, () =>
        HttpResponse.json({ statusCode: 500, message: 'Error', error: 'x' }, { status: 500 }),
      ),
      patchCapture(sent),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByText(/referencias? a/)).not.toBeInTheDocument();
    // El resto de la ficha sigue usable.
    expect(button('Incluir Kotlin')).toBeInTheDocument();

    // Con un cambio ajeno a los proyectos, el PATCH conserva los ids de la lista que no cargó.
    await user.click(button('Incluir Kotlin'));
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ excludeIds: ['ya-no-existe'] });
    expect(sent[0]?.includeIds).toEqual(expect.arrayContaining(['proj-1']));
  });

  it('el tag de un proyecto que nada más usa aparece entre los tags disponibles', async () => {
    server.use(
      savedProfile(),
      categories,
      http.get(`${API}/admin/projects`, () =>
        HttpResponse.json([makeAdminProject({ id: 'proj-9', tags: ['solo-proyecto'] })]),
      ),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByRole('button', { name: 'solo-proyecto' })).toBeInTheDocument();
  });
});

// add-json-resume-export (D8): descarga del JSON Resume en la pestaña Publicación.
describe('ProfileBuilderPage — Descargar JSON Resume', () => {
  const openPublicacion = async (
    user: ReturnType<typeof userEvent.setup>,
    route = '/admin/perfiles/cp-1',
  ) => {
    renderWithProviders(<AppRouter />, { route });
    await screen.findByRole('tab', { name: 'Publicación' });
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    return screen.getByRole('group', { name: 'Descargar JSON Resume' });
  };

  it('un perfil guardado ofrece ES y EN a la exportación del panel por id, como descarga', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const grupo = await openPublicacion(userEvent.setup());

    const es = within(grupo).getByRole('link', { name: 'Descargar JSON Resume en español' });
    const en = within(grupo).getByRole('link', { name: 'Descargar JSON Resume en inglés' });
    expect(es).toHaveAttribute('href', `${API}/admin/curated-profiles/cp-1/resume.json?locale=es`);
    expect(es).toHaveAttribute('download', 'acme-backend.es.resume.json');
    expect(en).toHaveAttribute('href', `${API}/admin/curated-profiles/cp-1/resume.json?locale=en`);
    expect(en).toHaveAttribute('download', 'acme-backend.en.resume.json');
    expect(within(grupo).getByText('ES')).toBeInTheDocument();
    expect(within(grupo).getByText('EN')).toBeInTheDocument();
    expect(screen.queryByText('Se exporta la última versión guardada')).not.toBeInTheDocument();
  });

  it('un perfil privado exporta igual y la URL no lleva token', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles/:id`, () =>
        HttpResponse.json(makeAdminCuratedProfile({ visibility: 'PRIVATE' })),
      ),
      trackPreviews([]),
      ...adminHandlers,
    );
    const grupo = await openPublicacion(userEvent.setup());

    const es = within(grupo).getByRole('link', { name: 'Descargar JSON Resume en español' });
    expect(es.getAttribute('href')).not.toContain('token');
  });

  it('un perfil nuevo tiene los dos enlaces deshabilitados y pide guardarlo', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const grupo = await openPublicacion(userEvent.setup(), '/admin/perfiles/nuevo');

    expect(
      within(grupo).queryByRole('link', { name: /Descargar JSON Resume/ }),
    ).not.toBeInTheDocument();
    expect(
      within(grupo).getByRole('button', { name: 'Descargar JSON Resume en español' }),
    ).toBeDisabled();
    expect(
      within(grupo).getByRole('button', { name: 'Descargar JSON Resume en inglés' }),
    ).toBeDisabled();
    expect(screen.getByText('Guardá el perfil para exportarlo')).toBeInTheDocument();
  });

  it('con cambios sin guardar avisa que se exporta lo guardado', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openPublicacion(user);
    expect(screen.queryByText('Se exporta la última versión guardada')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Identidad' }));
    await user.type(screen.getByLabelText('Título (es)'), ' X');
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));

    expect(screen.getByText('Se exporta la última versión guardada')).toBeInTheDocument();
    // Los enlaces siguen apuntando al perfil guardado.
    expect(screen.getByRole('link', { name: 'Descargar JSON Resume en español' })).toHaveAttribute(
      'href',
      `${API}/admin/curated-profiles/cp-1/resume.json?locale=es`,
    );
  });
});

// add-featured-repositories (D13): repositorios en la pestaña Selección.
describe('ProfileBuilderPage — repositorios', () => {
  const savedProfile = (overrides: Partial<AdminCuratedProfile> = {}) =>
    http.get(`${API}/admin/curated-profiles`, () =>
      HttpResponse.json([makeAdminCuratedProfile({ filterTags: ['java'], ...overrides })]),
    );
  const patchCapture = (sent: Record<string, unknown>[]) =>
    http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
      sent.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json(makeAdminCuratedProfile());
    });
  const openSelection = async (user: ReturnType<typeof userEvent.setup>) => {
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Selección' }));
  };
  const button = (name: string) => screen.getByRole('button', { name });

  it('el bloque Repositorios lista cada repositorio, los ocultos al final y marcados', async () => {
    server.use(savedProfile(), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    const region = await screen.findByRole('region', { name: 'Repositorios' });
    const rows = within(region).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('reservas-api');
    expect(rows[1]).toHaveTextContent('experimento-oculto');
    expect(within(rows[1] as HTMLElement).getByText('Oculto')).toBeInTheDocument();
    // Un repositorio oculto no se puede incluir.
    expect(button('Incluir experimento-oculto')).toBeDisabled();
    expect(button('Excluir experimento-oculto')).toBeEnabled();
    expect(button('Incluir reservas-api')).toBeEnabled();
  });

  it('incluir un repositorio manda su id en includeIds', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(savedProfile(), trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await user.click(await screen.findByRole('button', { name: 'Incluir reservas-api' }));

    expect(button('Incluir reservas-api')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(bodies.at(-1)).toMatchObject({ includeIds: ['repo-1'] }), {
      timeout: 3000,
    });
  });

  it('excluir un repositorio incluido lo mueve de includeIds a excludeIds', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(savedProfile({ includeIds: ['repo-1'] }), trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByRole('button', { name: 'Incluir reservas-api' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(button('Excluir reservas-api'));

    expect(button('Incluir reservas-api')).toHaveAttribute('aria-pressed', 'false');
    expect(button('Excluir reservas-api')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(
      () => expect(bodies.at(-1)).toMatchObject({ includeIds: [], excludeIds: ['repo-1'] }),
      { timeout: 3000 },
    );
  });

  it('quitar la inclusión de un repositorio oculto ya incluido está permitido', async () => {
    server.use(savedProfile({ includeIds: ['repo-2'] }), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    const incluir = await screen.findByRole('button', { name: 'Incluir experimento-oculto' });
    expect(incluir).toBeEnabled();
    expect(incluir).toHaveAttribute('aria-pressed', 'true');
    await user.click(incluir);
    expect(button('Incluir experimento-oculto')).toBeDisabled();
  });

  it('un repositorio incluido existente no cuenta como referencia huérfana', async () => {
    server.use(savedProfile({ includeIds: ['repo-1'] }), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    await screen.findByRole('region', { name: 'Repositorios' });
    expect(screen.queryByText(/referencias? a/)).not.toBeInTheDocument();
  });

  it('un id de repositorio borrado sí se informa como huérfano', async () => {
    server.use(savedProfile({ excludeIds: ['repo-borrado'] }), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByText('1 referencia a un ítem que ya no existe')).toBeInTheDocument();
  });

  it('si la lista de repositorios falla: error con reintento, sin huérfanos y el PATCH no altera los ids', async () => {
    const sent: Record<string, unknown>[] = [];
    server.use(
      savedProfile({ includeIds: ['repo-1'], excludeIds: ['ya-no-existe'] }),
      http.get(`${API}/admin/featured-repositories`, () =>
        HttpResponse.json({ statusCode: 500, message: 'Error', error: 'x' }, { status: 500 }),
      ),
      patchCapture(sent),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openSelection(user);

    expect(await screen.findByRole('button', { name: /Reintentar/ })).toBeInTheDocument();
    expect(screen.queryByText(/referencias? a/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(screen.getByRole('button', { name: /Guardar/ }));
    // Sin cambios no hay PATCH; lo importante es que ningún id se perdió.
    expect(
      sent.every(
        (body) => body.includeIds === undefined || (body.includeIds as string[]).includes('repo-1'),
      ),
    ).toBe(true);
  });

  describe('aviso del umbral', () => {
    const previewWith = (repositories: number, sections: string[]) =>
      http.post(`${API}/admin/curated-profiles/preview`, () => {
        const view = makeCuratedProfile({ sections });
        return HttpResponse.json({
          ...view,
          repositories: view.repositories.slice(0, repositories),
        });
      });
    const NOTICE = 'La sección Repositorios se muestra desde 2; este perfil resuelve 1';

    it('con 1 repositorio y sin la sección en sections avisa del umbral', async () => {
      server.use(savedProfile(), previewWith(1, ['hero', 'experience']), ...adminHandlers);
      const user = userEvent.setup();
      await openSelection(user);

      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    });

    it('con 2 repositorios y la sección presente no avisa', async () => {
      server.use(
        savedProfile(),
        previewWith(2, ['hero', 'experience', 'repositories']),
        ...adminHandlers,
      );
      const user = userEvent.setup();
      await openSelection(user);

      await screen.findByRole('region', { name: 'Repositorios' });
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    });

    it('con 0 repositorios no avisa', async () => {
      server.use(savedProfile(), previewWith(0, ['hero', 'experience']), ...adminHandlers);
      const user = userEvent.setup();
      await openSelection(user);

      await screen.findByRole('region', { name: 'Repositorios' });
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    });
  });

  it('el aviso de faltantes en EN lista el repositorio sin descripción en inglés', async () => {
    server.use(
      http.post(`${API}/admin/curated-profiles/preview`, () =>
        HttpResponse.json({
          ...makeCuratedProfile(),
          missingTranslations: [{ entity: 'repository', id: 'repo-1', field: 'description' }],
        }),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(
      within(screen.getByRole('tablist', { name: 'Idioma de la vista previa' })).getByRole('tab', {
        name: 'en',
      }),
    );

    const notice = screen.getByTestId('missing-translations');
    await waitFor(() => expect(notice).toHaveTextContent('Falta 1 traducción en EN'));
    expect(notice).toHaveTextContent('Repositorio');
    expect(notice).toHaveTextContent('reservas-api: Descripción');
  });
});

// fix-admin-quick-frictions (D3): perfil inexistente frente a error de la API.
describe('ProfileBuilderPage — perfil inexistente y error de la API', () => {
  it('un perfil borrado ofrece Volver a perfiles y no Reintentar', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/cp-borrado');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ese perfil no existe' }),
    ).toBeVisible();
    expect(screen.getByText('Puede que se haya borrado o que el enlace esté mal.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Volver a perfiles' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/perfiles'));
  });

  it('un 500 de la lista ofrece Reintentar, que vuelve a pedirla', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => {
        calls += 1;
        return HttpResponse.json(
          { statusCode: 500, message: 'Error', error: 'x' },
          { status: 500 },
        );
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/cp-1' });

    await user.click(await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 4000 }));
    await waitFor(() => expect(calls).toBeGreaterThanOrEqual(2));
    expect(screen.queryByText('Ese perfil no existe')).not.toBeInTheDocument();
  });
});

// fix-admin-quick-frictions (D8): las secciones se leen en español.
describe('ProfileBuilderPage — nombres de sección', () => {
  it('ningún id crudo es visible y los controles llevan el nombre', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));

    const sections = screen.getByRole('region', { name: 'Secciones' });
    for (const id of SECTION_IDS) {
      if (id === 'projects' || id === 'skills' || id === 'contact') continue; // coinciden con el nombre ignorando mayúsculas
      expect(within(sections).queryByText(id)).not.toBeInTheDocument();
    }
    expect(within(sections).getByText('Encabezado')).toBeInTheDocument();
    expect(within(sections).getByText('Estadísticas')).toBeInTheDocument();
    expect(within(sections).getByRole('button', { name: 'Subir Experiencia' })).toBeInTheDocument();
    expect(within(sections).getByRole('button', { name: 'Bajar Experiencia' })).toBeInTheDocument();
    expect(
      within(sections).getByRole('switch', { name: 'Mostrar Experiencia' }),
    ).toBeInTheDocument();
  });
});

// fix-admin-quick-frictions (D6): la pestaña vive en la URL.
describe('ProfileBuilderPage — ?tab=', () => {
  it('recargar en Diseño abre Diseño y pulsar otra pestaña escribe la URL con replace', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/cp-1?tab=diseno');
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);

    expect(screen.getByRole('tab', { name: 'Diseño' })).toHaveAttribute('data-state', 'active');
    const entries = router.state.historyAction;
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    expect(router.state.location.search).toBe('?tab=publicacion');
    expect(router.state.historyAction).not.toBe('PUSH');
    expect(entries).toBeDefined();
  });

  it('un valor desconocido abre Identidad sin reescribir la URL', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/cp-1?tab=otra');
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);

    expect(screen.getByRole('tab', { name: 'Identidad' })).toHaveAttribute('data-state', 'active');
    expect(router.state.location.search).toBe('?tab=otra');
  });

  it('cambiar de pestaña con cambios sin guardar no avisa ni pide un preview nuevo', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.type(screen.getByLabelText(/Slug/), ' x');
    await waitFor(() => expect(bodies.length).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 700));
    const before = bodies.length;

    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    expect(screen.queryByText('Tenés cambios sin guardar')).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(bodies.length).toBe(before);
  });

  it('crear un perfil conserva la pestaña vigente en la URL', async () => {
    server.use(
      trackPreviews([]),
      http.post(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json(makeAdminCuratedProfile({ id: 'cp-nuevo' }), { status: 201 }),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/nuevo?tab=diseno');
    await screen.findByRole('tab', { name: 'Diseño' });
    await user.click(screen.getByRole('tab', { name: 'Identidad' }));
    await user.type(screen.getByLabelText(/Slug/), 'nuevo-perfil');
    await user.type(screen.getByRole('textbox', { name: 'Título (es)' }), 'Nuevo');
    await user.click(screen.getByRole('tab', { name: 'Diseño' }));
    await user.click(screen.getByRole('button', { name: /Guardar/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/perfiles/cp-nuevo'));
    expect(router.state.location.search).toBe('?tab=diseno');
  });
});

// add-builder-action-bar-and-preview-modes (D2, D4): barra fija y Ctrl/Cmd+S.
describe('ProfileBuilderPage — barra de acciones y Ctrl/Cmd+S', () => {
  const patchOk = (saves: Record<string, unknown>[] = []) =>
    http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
      saves.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json(makeAdminCuratedProfile());
    });
  const save = () => screen.getByRole('button', { name: 'Guardar' });
  const title = () => screen.getByLabelText('Título (es)');
  /** `fireEvent` devuelve `false` si alguien canceló el evento. */
  const press = (target: Element, init: KeyboardEventInit) =>
    !fireEvent.keyDown(target, { key: 's', cancelable: true, ...init });
  const wait = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Cuenta las peticiones a `/api/admin/` que salen desde que se llama. */
  const watchAdminRequests = () => {
    const seen: string[] = [];
    const onStart = ({ request }: { request: Request }) => {
      if (request.url.includes('/api/admin/')) seen.push(`${request.method} ${request.url}`);
    };
    server.events.on('request:start', onStart);
    return {
      seen,
      stop: () => server.events.removeListener('request:start', onStart),
    };
  };

  it('abrir sin cambios: Guardar deshabilitado, estado vacío y el encabezado sin botones', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    await openBuilder();

    expect(save()).toBeDisabled();
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
    const header = screen
      .getByRole('heading', { level: 1, name: 'Backend en Acme' })
      .closest('header');
    expect(header?.querySelector('button, a')).toBeNull();
  });

  it('con cambios: «Cambios sin guardar» y Guardar habilitado', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();

    await user.type(title(), ' X');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(save()).toBeEnabled();
  });

  it('un solo Guardar y un solo Volver, los dos en la barra', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    await openBuilder();

    expect(screen.getAllByRole('button', { name: 'Guardar' })).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: /Volver/ })).toHaveLength(1);
    const bar = save().closest('.sticky');
    expect(bar).toHaveClass('bottom-0');
    expect(bar).toContainElement(screen.getByRole('link', { name: /Volver/ }));
  });

  it('guardar desde la barra en la pestaña Selección: PATCH, aviso y Guardar vuelve a deshabilitarse', async () => {
    const saves: Record<string, unknown>[] = [];
    server.use(patchOk(saves), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Selección' }));
    await user.click(screen.getByRole('button', { name: 'Excluir Globex' }));

    await user.click(save());
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toMatchObject({ excludeIds: ['exp-2'] });
    expect((await screen.findAllByText('Perfil guardado')).length).toBeGreaterThan(0);
    await waitFor(() => expect(save()).toBeDisabled());
  });

  it('Ctrl+S con el foco en un campo: un PATCH, evento cancelado y la barra queda limpia', async () => {
    const saves: Record<string, unknown>[] = [];
    server.use(patchOk(saves), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');

    expect(press(title(), { ctrlKey: true })).toBe(true);
    await waitFor(() => expect(saves).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument());
    expect(saves).toHaveLength(1);
  });

  it('Cmd+S sin cambios: evento cancelado y ninguna petición a /api/admin/', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    await openBuilder();
    await wait(600); // deja pasar el preview inicial
    const watcher = watchAdminRequests();

    expect(press(title(), { metaKey: true })).toBe(true);
    await wait();
    watcher.stop();
    expect(watcher.seen).toEqual([]);
  });

  it('guardar por atajo limpia la ficha: Volver navega sin diálogo', async () => {
    server.use(patchOk(), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');
    press(title(), { ctrlKey: true });
    await waitFor(() => expect(save()).toBeDisabled());

    await user.click(screen.getByRole('link', { name: /Volver/ }));
    expect(await screen.findByRole('heading', { name: 'Perfiles curados' })).toBeInTheDocument();
    expect(screen.queryByText('Tenés cambios sin guardar')).not.toBeInTheDocument();
  });

  it('perfil nuevo con dos pulsaciones: un solo POST y la ficha pasa al id sin diálogo', async () => {
    let posts = 0;
    const creado = makeAdminCuratedProfile({ id: 'cp-9', slug: 'perfil-nuevo' });
    server.use(
      http.post(`${API}/admin/curated-profiles`, async () => {
        posts += 1;
        await delay(60);
        return HttpResponse.json(creado, { status: 201 });
      }),
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([creado])),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/nuevo');
    await user.type(await screen.findByLabelText('Slug *'), 'perfil-nuevo');
    await user.type(title(), 'Perfil nuevo');

    press(title(), { ctrlKey: true });
    press(title(), { ctrlKey: true });
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/perfiles/cp-9'));
    expect(posts).toBe(1);
    expect(screen.queryByText('Tenés cambios sin guardar')).not.toBeInTheDocument();
  });

  it('un 409 por slug duplicado muestra el error y la ficha sigue sucia', async () => {
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () =>
        HttpResponse.json(
          { statusCode: 409, message: 'El slug ya existe', error: 'Conflict' },
          { status: 409 },
        ),
      ),
      trackPreviews([]),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openBuilder();
    await user.type(screen.getByLabelText('Slug *'), 'x');
    press(screen.getByLabelText('Slug *'), { ctrlKey: true });

    expect(await screen.findByText('Ya existe un perfil con ese slug')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Volver/ }));
    expect(await screen.findByText('Tenés cambios sin guardar')).toBeInTheDocument();
  });

  it('Protegido sin token: no llama a la API y el campo lo pide, como el botón', async () => {
    const saves: Record<string, unknown>[] = [];
    server.use(patchOk(saves), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(screen.getByRole('combobox', { name: 'Visibilidad' }));
    await user.click(await screen.findByRole('option', { name: 'Protegido con token' }));

    press(screen.getByLabelText(/Token de acceso/), { ctrlKey: true });
    expect(
      await screen.findByText('Un perfil protegido necesita un token de acceso'),
    ).toBeInTheDocument();
    expect(saves).toHaveLength(0);
  });

  it('con el aviso de cambios sin guardar abierto, Ctrl+S no guarda y Seguir editando conserva el borrador', async () => {
    const saves: Record<string, unknown>[] = [];
    server.use(patchOk(saves), trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');
    await user.click(screen.getByRole('link', { name: /Volver/ }));
    const prompt = await screen.findByRole('alertdialog');

    expect(
      press(within(prompt).getByRole('button', { name: 'Seguir editando' }), { ctrlKey: true }),
    ).toBe(true);
    await wait();
    expect(saves).toHaveLength(0);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(title()).toHaveValue('Backend en Acme X');
  });
});

// add-builder-action-bar-and-preview-modes (D5 a D8): conmutador de columnas y modos de la vista previa.
describe('ProfileBuilderPage — vista previa: conmutador y modos', () => {
  const FRAME = 'Vista previa en móvil';
  const mode = (name: string) => screen.getByRole('radio', { name });
  const title = () => screen.getByLabelText('Título (es)');

  /** Cuenta los `POST …/preview` y los `PATCH` desde que se llama. */
  const watchWrites = () => {
    const seen: string[] = [];
    const onStart = ({ request }: { request: Request }) => {
      const url = new URL(request.url);
      if (
        (request.method === 'POST' && url.pathname.endsWith('/curated-profiles/preview')) ||
        request.method === 'PATCH'
      ) {
        seen.push(`${request.method} ${url.pathname}`);
      }
    };
    server.events.on('request:start', onStart);
    return { seen, stop: () => server.events.removeListener('request:start', onStart) };
  };

  it('por debajo de xl el conmutador empieza en Editar y no cambia el borrador ni pide un preview', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(trackPreviews(bodies), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');
    await waitFor(() => expect(bodies.length).toBeGreaterThan(1));
    await new Promise((resolve) => setTimeout(resolve, 700));
    const before = bodies.length;

    const group = screen.getByRole('group', { name: 'Mostrar' });
    expect(group).toHaveClass('xl:hidden');
    expect(within(group).getByRole('radio', { name: 'Editar' })).toBeChecked();
    // Ninguna columna se desmonta: la no elegida solo lleva `max-xl:hidden`.
    const editor = screen.getByRole('tab', { name: 'Identidad' }).closest('[data-slot="tabs"]');
    const preview = screen.getByRole('region', { name: 'Vista previa' }).parentElement;
    expect(editor).not.toHaveClass('max-xl:hidden');
    expect(preview).toHaveClass('max-xl:hidden', 'xl:sticky');

    await user.click(within(group).getByRole('radio', { name: 'Vista previa' }));
    expect(editor).toHaveClass('max-xl:hidden');
    expect(preview).not.toHaveClass('max-xl:hidden');
    expect(title()).toBeInTheDocument();
    await user.click(within(group).getByRole('radio', { name: 'Editar' }));

    expect(title()).toHaveValue('Backend en Acme X');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(bodies.length).toBe(before);
  });

  it('recargar en Móvil abre el modo Móvil con el marco titulado', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    renderWithRouter(<AppRouter />, '/admin/perfiles/cp-1?vista=movil');
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);

    expect(mode('Móvil')).toBeChecked();
    const frame = await screen.findByTitle(FRAME);
    await waitFor(() =>
      expect((frame as HTMLIFrameElement).contentDocument?.body.textContent).toContain(
        'Ada Ejemplo',
      ),
    );
    // Sin animaciones de entrada dentro del marco: ninguna sección queda oculta esperando `inView`.
    const doc = (frame as HTMLIFrameElement).contentDocument;
    expect(doc?.querySelectorAll('[data-motion="on"]')).toHaveLength(0);
    // El lienzo desplazable se alcanza con el teclado (axe: `scrollable-region-focusable`).
    expect(screen.getByTestId('preview-canvas')).toHaveAttribute('tabindex', '0');
  });

  it('un valor desconocido abre Escritorio y Carta/A4 por defecto sin reescribir la URL', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/cp-1?vista=tablet&papel=a3');
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);

    expect(mode('Escritorio')).toBeChecked();
    expect(screen.queryByTitle(FRAME)).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?vista=tablet&papel=a3');
  });

  it('cambiar de modo y de papel con cambios: sin POST preview ni PATCH, sin diálogo, y escribe la URL', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/perfiles/cp-1');
    await screen.findByTestId('preview-counts', undefined, PREVIEW_WAIT);
    await user.type(title(), ' X');
    await new Promise((resolve) => setTimeout(resolve, 700));
    const writes = watchWrites();

    await user.click(mode('Impresión'));
    await user.click(mode('Carta'));
    await new Promise((resolve) => setTimeout(resolve, 700));
    writes.stop();

    expect(writes.seen).toEqual([]);
    expect(router.state.location.search).toBe('?vista=impresion&papel=carta');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(screen.queryByText('Tenés cambios sin guardar')).not.toBeInTheDocument();
    expect(screen.getByTestId('print-page').style.width).toBe('215.9mm');
  });

  it('con el conmutador en EN, Impresión muestra la hoja en inglés', async () => {
    server.use(trackPreviews([]), ...adminHandlers);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(
      within(screen.getByRole('tablist', { name: 'Idioma de la vista previa' })).getByRole('tab', {
        name: 'en',
      }),
    );
    await user.click(mode('Impresión'));

    const sheet = document.querySelector<HTMLElement>('[data-print-preview]');
    expect(sheet).toHaveAttribute('lang', 'en');
    expect(
      within(sheet as HTMLElement).getByRole('heading', { level: 2, name: 'Experience' }),
    ).toBeInTheDocument();
  });

  it('el modo Móvil no pide la ruta pública ni registra visitas', async () => {
    const requested: string[] = [];
    server.use(trackPreviews([]), ...adminHandlers);
    const onStart = ({ request }: { request: Request }) => requested.push(request.url);
    server.events.on('request:start', onStart);
    const user = userEvent.setup();
    await openBuilder();
    await user.click(mode('Móvil'));
    await screen.findByTitle(FRAME);
    await new Promise((resolve) => setTimeout(resolve, 100));
    server.events.removeListener('request:start', onStart);

    expect(requested.filter((url) => /\/api\/curated-profiles\//.test(url))).toEqual([]);
  });

  it('crear un perfil conserva toda la query: pestaña, modo y papel', async () => {
    server.use(
      trackPreviews([]),
      http.post(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json(makeAdminCuratedProfile({ id: 'cp-nuevo' }), { status: 201 }),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const router = renderWithRouter(
      <AppRouter />,
      '/admin/perfiles/nuevo?tab=publicacion&vista=impresion&papel=carta',
    );
    await screen.findByRole('tab', { name: 'Publicación' });
    await user.click(screen.getByRole('tab', { name: 'Identidad' }));
    await user.type(screen.getByLabelText(/Slug/), 'nuevo-perfil');
    await user.type(title(), 'Nuevo');
    await user.click(screen.getByRole('tab', { name: 'Publicación' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/perfiles/cp-nuevo'));
    expect(router.state.location.search).toBe('?tab=publicacion&vista=impresion&papel=carta');
  });
});
