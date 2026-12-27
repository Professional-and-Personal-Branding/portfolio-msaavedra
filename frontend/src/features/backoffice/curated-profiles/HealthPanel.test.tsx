import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile, makeHealth, makeHealthCheck } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const PREVIEW_WAIT = { timeout: 5000 };

const openPublication = async (route = '/admin/perfiles/cp-1?tab=publicacion') => {
  renderWithProviders(<AppRouter />, { route });
  return screen.findByRole('region', { name: 'Antes de publicar' }, PREVIEW_WAIT);
};

const serveHealth = (health: ReturnType<typeof makeHealth>) =>
  server.use(
    http.get(`${API}/admin/consistency/curated-profiles/:id`, () => HttpResponse.json(health)),
  );

const MISSING_EN = [
  makeHealthCheck({
    code: 'i18n.missing-translation',
    severity: 'info',
    entityType: 'curatedProfile',
    field: 'title',
    message: 'Falta el texto en inglés de title.',
    params: { locale: 'en' },
  }),
  makeHealthCheck({
    code: 'i18n.missing-translation',
    severity: 'info',
    entityType: 'experience',
    entityId: 'exp-1',
    entityLabel: 'Acme Corp',
    field: 'summary',
    message: 'Falta el texto en inglés de summary.',
    params: { locale: 'en' },
  }),
];

describe('HealthPanel — Antes de publicar', () => {
  it('Perfil listo: muestra «Listo» sin hallazgos', async () => {
    server.use(...adminHandlers);
    const panel = await openPublication();
    expect(await within(panel).findByText('Listo')).toBeVisible();
    expect(within(panel).getByText('Sin hallazgos')).toBeVisible();
    expect(within(panel).queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('agrupa por severidad y enlaza cada hallazgo a su pestaña', async () => {
    server.use(...adminHandlers);
    serveHealth(
      makeHealth({
        checks: [
          makeHealthCheck({
            severity: 'error',
            code: 'curated.no-experiences',
            field: null,
            message: 'Con sus criterios actuales no muestra ninguna experiencia.',
          }),
          makeHealthCheck({
            severity: 'warning',
            code: 'section.single-item',
            field: 'sections',
            message: 'La sección Skills muestra un solo ítem.',
          }),
        ],
      }),
    );
    const panel = await openPublication();
    const errors = await within(panel).findByRole('region', { name: 'Errores' });
    expect(
      within(errors).getByText('Con sus criterios actuales no muestra ninguna experiencia.'),
    ).toBeVisible();
    expect(
      within(errors).getByRole('link', { name: /^Abrir acme-backend: Con sus criterios/ }),
    ).toHaveAttribute('href', '/admin/perfiles/cp-1?tab=seleccion');
    const warnings = within(panel).getByRole('region', { name: 'Avisos' });
    expect(within(warnings).getByRole('link', { name: /^Abrir acme-backend/ })).toHaveAttribute(
      'href',
      '/admin/perfiles/cp-1?tab=diseno',
    );
    expect(within(panel).getByText('Con errores')).toBeVisible();
  });

  it('agrupa las traducciones faltantes por idioma en un <details> cerrado', async () => {
    server.use(...adminHandlers);
    serveHealth(makeHealth({ checks: MISSING_EN }));
    const panel = await openPublication();
    const summary = await within(panel).findByText('Faltan 2 textos en inglés');
    const details = summary.closest('details');
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute('open');
    await userEvent.setup().click(summary);
    expect(details).toHaveAttribute('open');
    expect(
      within(details as HTMLElement).getByText('Falta el texto en inglés de title.'),
    ).toBeVisible();
  });

  it('Sin guardar: avisa que hay que guardar y no pide la salud', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/admin/consistency/curated-profiles/:id`, () => {
        requests += 1;
        return HttpResponse.json(makeHealth());
      }),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/nuevo?tab=publicacion' });
    const panel = await screen.findByRole('region', { name: 'Antes de publicar' }, PREVIEW_WAIT);
    expect(within(panel).getByText('Guardá el perfil para revisar su salud.')).toBeVisible();
    expect(requests).toBe(0);
  });

  it('Archivado: no se pinta el panel', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([makeAdminCuratedProfile({ archivedAt: '2026-10-01T00:00:00.000Z' })]),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles/cp-1?tab=publicacion' });
    await screen.findByRole('group', { name: 'Descargar JSON Resume' }, PREVIEW_WAIT);
    expect(screen.queryByRole('region', { name: 'Antes de publicar' })).toBeNull();
  });

  it('con cambios sin guardar avisa que refleja lo último guardado', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const panel = await openPublication();
    await within(panel).findByText('Listo');
    expect(within(panel).queryByText(/Refleja lo último guardado/)).toBeNull();
    await user.click(screen.getByRole('switch', { name: 'Enumerar en la home y el sitemap' }));
    expect(
      await within(panel).findByText('Refleja lo último guardado. Guardá para volver a revisar.'),
    ).toBeVisible();
  });

  it('Si falla: muestra el error con Reintentar, que vuelve a pedir', async () => {
    let fail = true;
    server.use(...adminHandlers);
    // El último `server.use` gana: el handler propio va después del de `adminHandlers`.
    server.use(
      http.get(`${API}/admin/consistency/curated-profiles/:id`, () =>
        fail
          ? HttpResponse.json({ statusCode: 500, message: 'boom' }, { status: 500 })
          : HttpResponse.json(makeHealth()),
      ),
    );
    const user = userEvent.setup();
    const panel = await openPublication();
    expect(
      await within(panel).findByText(
        'No se pudo revisar la salud del perfil.',
        undefined,
        PREVIEW_WAIT,
      ),
    ).toBeVisible();
    fail = false;
    await user.click(within(panel).getByRole('button', { name: 'Reintentar' }));
    expect(await within(panel).findByText('Listo')).toBeVisible();
    await waitFor(() =>
      expect(within(panel).queryByRole('button', { name: 'Reintentar' })).toBeNull(),
    );
  });

  it('axe: sin violaciones con los tres grupos y las traducciones', async () => {
    server.use(...adminHandlers);
    serveHealth(
      makeHealth({
        checks: [
          makeHealthCheck({ severity: 'error', code: 'curated.no-experiences', field: null }),
          makeHealthCheck({ severity: 'warning', code: 'section.empty', field: 'sections' }),
          ...MISSING_EN,
        ],
      }),
    );
    const panel = await openPublication();
    await within(panel).findByRole('region', { name: 'Errores' });
    // jsdom no calcula estilos: el contraste lo verifica `a11y:check` sobre la app real.
    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
