import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { API, http, HttpResponse, server } from '@/test/msw';
import { makeCvConsistency } from '@/test/fixtures/admin';
import { adminKeys, invalidate, useCvConsistency, useReviewBadge } from './use-admin-api';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60 * 1000, retry: false } } });

/** Cliente con la revisión y la salud ya cargadas (frescas) para ver cuál invalida cada clave. */
function seeded() {
  const client = newClient();
  client.setQueryData(adminKeys.consistency, makeCvConsistency());
  client.setQueryData(adminKeys.curatedProfilesHealth, []);
  client.setQueryData(adminKeys.curatedProfileHealth('cp-1'), {});
  client.setQueryData(adminKeys.applications, []);
  client.setQueryData(adminKeys.experiences, []);
  return client;
}

const invalidated = (client: QueryClient, key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated === true;

describe('invalidate (D12 de add-curated-profile-health)', () => {
  it('las claves de la salud cuelgan de la revisión', () => {
    expect(adminKeys.curatedProfilesHealth.slice(0, 2)).toEqual(adminKeys.consistency);
    expect(adminKeys.curatedProfileHealth('cp-1').slice(0, 3)).toEqual(
      adminKeys.curatedProfilesHealth,
    );
  });

  it('invalidar experiences invalida la revisión y la salud', () => {
    const client = seeded();
    invalidate(client, adminKeys.experiences);
    expect(invalidated(client, adminKeys.experiences)).toBe(true);
    expect(invalidated(client, adminKeys.consistency)).toBe(true);
    expect(invalidated(client, adminKeys.curatedProfilesHealth)).toBe(true);
    expect(invalidated(client, adminKeys.curatedProfileHealth('cp-1'))).toBe(true);
  });

  it.each([
    ['skillCategories', adminKeys.skillCategories],
    ['curatedProfiles', adminKeys.curatedProfiles],
    ['profile', adminKeys.profile],
    ['languages', adminKeys.languages],
    ['education', adminKeys.education],
    ['certifications', adminKeys.certifications],
    ['projects', adminKeys.projects],
    ['featuredRepositories', adminKeys.featuredRepositories],
    ['socialLinks', adminKeys.socialLinks],
    ['shareLinks', adminKeys.shareLinks('cp-1')],
    ['jobPostings', adminKeys.jobPostings],
  ])('invalidar %s también invalida la revisión', (_name, key) => {
    const client = seeded();
    invalidate(client, key);
    expect(invalidated(client, adminKeys.consistency)).toBe(true);
  });

  it.each([
    ['applications', adminKeys.applications],
    ['applicationSummary', adminKeys.applicationSummary],
    ['analytics', adminKeys.analytics('2026-11-01', '2026-11-30')],
    ['integrations', adminKeys.integrations],
    ['aiUsage', adminKeys.aiUsage],
    ['themes', adminKeys.themes],
  ])('invalidar %s no toca la revisión ni la salud', (_name, key) => {
    const client = seeded();
    invalidate(client, key);
    expect(invalidated(client, adminKeys.consistency)).toBe(false);
    expect(invalidated(client, adminKeys.curatedProfilesHealth)).toBe(false);
    expect(invalidated(client, adminKeys.curatedProfileHealth('cp-1'))).toBe(false);
  });
});

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

describe('useCvConsistency y useReviewBadge', () => {
  it('useCvConsistency mantiene staleTime 0 y refetchOnMount always', async () => {
    server.use(http.get(`${API}/admin/consistency`, () => HttpResponse.json(makeCvConsistency())));
    const client = newClient();
    const { result } = renderHook(() => useCvConsistency(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const options = client.getQueryCache().find({ queryKey: adminKeys.consistency })
      ?.observers[0]?.options;
    expect(options?.staleTime).toBe(0);
    expect(options?.refetchOnMount).toBe('always');
  });

  it('useReviewBadge comparte la clave de Revisión con 5 minutos de vigencia', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/admin/consistency`, () => {
        requests += 1;
        return HttpResponse.json(makeCvConsistency());
      }),
    );
    const client = newClient();
    const { result } = renderHook(() => useReviewBadge(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const query = client.getQueryCache().find({ queryKey: adminKeys.consistency });
    expect(query?.observers[0]?.options.staleTime).toBe(5 * 60 * 1000);
    // Un segundo observador del mismo dato no repite la petición (misma clave, dato fresco).
    renderHook(() => useReviewBadge(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(requests).toBe(1);
  });
});
