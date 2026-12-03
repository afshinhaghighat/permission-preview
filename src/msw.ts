import { http, HttpResponse, delay, type HttpHandler } from 'msw';
import { parseEndpointKey, resolveEndpoint, type PermissionConfig, type PreviewStore } from './core';

export interface CreateHandlersOptions<R extends string> {
  /** The same store the React provider uses. */
  store: PreviewStore<R>;
  /**
   * Prefix prepended to every endpoint path, e.g. `"https://api.example.com"`
   * or `"/v1"`. Defaults to `""` (same origin).
   */
  baseUrl?: string;
}

/**
 * Build MSW request handlers from the `endpoints` section of a permission
 * config. Each request is answered according to the store's current role and
 * scenario, so a role switch changes API outcomes immediately.
 */
export function createHandlers<R extends string, C extends string>(
  config: PermissionConfig<R, C>,
  { store, baseUrl = '' }: CreateHandlersOptions<R>,
): HttpHandler[] {
  const base = baseUrl.replace(/\/+$/, '');
  const basePath = base ? new URL(base, 'http://localhost').pathname.replace(/\/+$/, '') : '';
  return Object.keys(config.endpoints).map((key) => {
    const { method, path } = parseEndpointKey(key);
    const verb = method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options';
    const route = http[verb] ?? http.all;
    return route(base + path, async ({ request }) => {
      const { role, scenario } = store.getState();
      const url = new URL(request.url);
      const pathname = url.pathname.startsWith(basePath)
        ? url.pathname.slice(basePath.length) || '/'
        : url.pathname;
      const outcome = resolveEndpoint(config, { role, scenario, method, pathname });
      if (outcome.kind === 'loading') {
        await delay('infinite');
        return;
      }
      if (outcome.kind === 'unmatched') return;
      if (outcome.delay) await delay(outcome.delay);
      return HttpResponse.json(outcome.body as never, {
        status: outcome.status,
        headers: { 'x-permission-preview': `${outcome.kind}; role=${role}`, ...outcome.headers },
      });
    });
  });
}
