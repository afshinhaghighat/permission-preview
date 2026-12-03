// @vitest-environment node
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPreviewStore } from '../src/core';
import { createHandlers } from '../src/msw';
import { permissions } from '../example/src/permissions';

const store = createPreviewStore(permissions, { storageKey: false, readUrl: false });
const server = setupServer(...createHandlers(permissions, { store, baseUrl: 'https://api.test/v1' }));
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());

const api = (method: string, path: string) => fetch(`https://api.test/v1${path}`, { method });

describe('MSW handlers', () => {
  it('answers according to the store role', async () => {
    store.setRole('editor');
    expect((await api('PATCH', '/api/documents/1')).status).toBe(200);
    store.setRole('support');
    const res = await api('PATCH', '/api/documents/1');
    expect(res.status).toBe(403);
    expect(res.headers.get('x-permission-preview')).toBe('forbidden; role=support');
    expect(await res.json()).toMatchObject({ error: 'support_read_only' });
    expect((await api('GET', '/api/documents/1/audit')).status).toBe(200);
  });

  it('simulates unauthorized and loading scenarios', async () => {
    store.setScenario('unauthorized');
    expect((await api('GET', '/api/documents/1')).status).toBe(401);
    store.setScenario('loading');
    const winner = await Promise.race([
      api('GET', '/api/documents/1').then(() => 'responded'),
      new Promise((r) => setTimeout(() => r('pending'), 150)),
    ]);
    expect(winner).toBe('pending');
    store.setScenario('normal');
  });
});
