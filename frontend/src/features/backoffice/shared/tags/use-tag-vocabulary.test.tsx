import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { useTagVocabulary } from './use-tag-vocabulary';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const wrapperFor = (client: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };

const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 5 * 60_000 } } });

describe('useTagVocabulary', () => {
  it('Las cinco listas: devuelve el vocabulario con los tags de todas', async () => {
    server.use(...adminHandlers);
    const { result } = renderHook(() => useTagVocabulary(), { wrapper: wrapperFor(newClient()) });

    await waitFor(() => expect(result.current).not.toBeNull(), { timeout: 5000 });
    expect(result.current?.tags).toEqual(expect.arrayContaining(['java', 'nodejs', 'leadership']));
  });

  it('Una lista falla: devuelve null', async () => {
    let profileCalls = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => {
        profileCalls += 1;
        return HttpResponse.json({ message: 'error' }, { status: 500 });
      }),
      ...adminHandlers,
    );
    const { result } = renderHook(() => useTagVocabulary(), { wrapper: wrapperFor(newClient()) });

    await waitFor(() => expect(profileCalls).toBeGreaterThan(0), { timeout: 5000 });
    expect(result.current).toBeNull();
  });

  it('Caché: con las listas ya cargadas no hay GET nuevos al montar', async () => {
    const calls: string[] = [];
    server.use(
      http.get(/\/api\/admin\//, ({ request }) => {
        calls.push(new URL(request.url).pathname);
        return undefined;
      }),
      ...adminHandlers,
    );
    const client = newClient();
    const first = renderHook(() => useTagVocabulary(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(first.result.current).not.toBeNull(), { timeout: 5000 });
    const before = calls.length;
    expect(before).toBe(5);

    const second = renderHook(() => useTagVocabulary(), { wrapper: wrapperFor(client) });
    expect(second.result.current).not.toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls).toHaveLength(before);
  });
});
