import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AI_DISABLED_USAGE, makeAiUsage } from '@/test/fixtures/ai';
import { makeCuratedProfile, makeExperience } from '@/test/fixtures/curated-profile';
import { makeEstimate } from '@/test/fixtures/translation';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import type { Locale } from '@/shared/i18n/locale';
import type { PreviewCuratedProfile } from '@/shared/types/portfolio';
import type { AiUsage } from '../shared/admin-types';
import { MissingTranslationsNotice } from './MissingTranslationsNotice';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const WAIT = { timeout: 5000 };

const data: PreviewCuratedProfile = {
  ...makeCuratedProfile({
    experiences: [makeExperience({ id: 'exp-1', company: 'Acme Corp', role: 'Senior Backend' })],
  }),
  missingTranslations: [{ entity: 'experience', id: 'exp-1', field: 'summary' }],
};

function usageHandler(usage: AiUsage | 'error' | 'never') {
  return http.get(`${API}/admin/ai/usage`, async () => {
    if (usage === 'error') return HttpResponse.json({ message: 'boom' }, { status: 500 });
    if (usage === 'never') return new Promise<Response>(() => undefined);
    return HttpResponse.json(usage);
  });
}

function renderNotice(
  usage: AiUsage | 'error' | 'never',
  props: { locale?: Locale; isDirty?: boolean; pending?: boolean } = {},
) {
  server.use(usageHandler(usage), ...adminHandlers);
  return renderWithProviders(
    <MissingTranslationsNotice
      data={data}
      locale={props.locale ?? 'en'}
      pending={props.pending ?? false}
      curatedProfileId="cp-1"
      isDirty={props.isDirty ?? false}
    />,
  );
}

const BUTTON = { name: 'Proponer traducción' };

describe('MissingTranslationsNotice — Proponer traducción', () => {
  it('con la IA apagada no hay botón y el texto del aviso es el de siempre', async () => {
    renderNotice(AI_DISABLED_USAGE);
    const notice = screen.getByTestId('missing-translations');
    await waitFor(() => expect(notice).toHaveTextContent('Falta 1 traducción en EN'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByRole('button', BUTTON)).toBeNull();
    expect(notice.textContent).toBe(
      'Falta 1 traducción en EN' +
        'Es solo un aviso: podés guardar y publicar igual. Donde falta, el perfil se muestra en español.' +
        'Experiencias' +
        'Acme Corp — Senior Backend: Resumen',
    );
  });

  it('mientras la consulta de uso carga, no hay botón', () => {
    renderNotice('never');
    expect(screen.queryByRole('button', BUTTON)).toBeNull();
  });

  it('si la consulta de uso falla, no hay botón', async () => {
    renderNotice('error');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByRole('button', BUTTON)).toBeNull();
  });

  it('con la IA encendida y el preview en EN: el botón está habilitado', async () => {
    renderNotice(makeAiUsage());
    expect(await screen.findByRole('button', BUTTON, WAIT)).toBeEnabled();
  });

  it('con el preview en ES no hay botón', async () => {
    renderNotice(makeAiUsage(), { locale: 'es' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByRole('button', BUTTON)).toBeNull();
  });

  it('con cambios sin guardar queda deshabilitado y dice por qué', async () => {
    renderNotice(makeAiUsage(), { isDirty: true });
    const button = await screen.findByRole('button', BUTTON, WAIT);
    expect(button).toBeDisabled();
    const reason = screen.getByText('Guardá los cambios para proponer traducciones');
    expect(button).toHaveAttribute('aria-describedby', reason.id);
  });

  it('con el tope agotado queda deshabilitado con el texto de estado', async () => {
    renderNotice(makeAiUsage({ state: 'EXHAUSTED', remainingUsd: 0 }));
    const button = await screen.findByRole('button', BUTTON, WAIT);
    expect(button).toBeDisabled();
    expect(screen.getByText('Se alcanzó el tope de IA del mes')).toBeInTheDocument();
  });

  it('mientras el preview carga no hay botón', async () => {
    renderNotice(makeAiUsage(), { pending: true });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByRole('button', BUTTON)).toBeNull();
  });

  it('los faltantes del perfil curado viajan con su id guardado y no con «preview»', async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API}/admin/translations/estimate`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(makeEstimate());
      }),
    );
    server.use(usageHandler(makeAiUsage()), ...adminHandlers);
    renderWithProviders(
      <MissingTranslationsNotice
        data={{
          ...data,
          missingTranslations: [
            { entity: 'curatedProfile', id: 'preview', field: 'description' },
            { entity: 'experience', id: 'exp-1', field: 'summary' },
          ],
        }}
        locale="en"
        pending={false}
        curatedProfileId="cp-9"
        isDirty={false}
      />,
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', BUTTON, WAIT));
    await screen.findByRole('dialog', undefined, WAIT);
    await waitFor(() => expect(urls).toHaveLength(1), WAIT);
    expect(new URL(urls[0] ?? '').searchParams.get('items')).toBe(
      'curatedProfile:cp-9:description,experience:exp-1:summary',
    );
  });

  it('el botón abre el diálogo y pide la estimación con los faltantes en el orden del aviso', async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API}/admin/translations/estimate`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(makeEstimate());
      }),
    );
    renderNotice(makeAiUsage());
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', BUTTON, WAIT));
    const dialog = await screen.findByRole('dialog', undefined, WAIT);
    expect(
      await within(dialog).findByText('Hasta 0,0102 USD por 2 muestras', undefined, WAIT),
    ).toBeInTheDocument();
    expect(new URL(urls[0] ?? '').searchParams.get('items')).toBe('experience:exp-1:summary');
    // Hay dos «Cerrar»: la X de `DialogContent` y el botón del pie; se usa el del pie.
    await user.click(within(dialog).getAllByRole('button', { name: 'Cerrar' }).at(-1) as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
