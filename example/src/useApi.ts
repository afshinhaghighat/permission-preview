import { useCallback, useEffect, useState } from 'react';

export type ApiResult<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: T; code: number }
  | { status: 'forbidden'; code: number; message: string }
  | { status: 'unauthorized'; code: number; message: string }
  | { status: 'error'; code: number; message: string };

export async function callApi<T>(method: string, url: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { method, headers: { 'content-type': 'application/json' } });
    const body = await res.json().catch(() => null);
    if (res.ok) return { status: 'ok', data: body as T, code: res.status };
    const message = (body && (body.message || body.error)) || res.statusText;
    if (res.status === 401) return { status: 'unauthorized', code: 401, message };
    if (res.status === 403) return { status: 'forbidden', code: 403, message };
    return { status: 'error', code: res.status, message };
  } catch (err) {
    return { status: 'error', code: 0, message: String(err) };
  }
}

/** Fetch `url` whenever `key` changes; exposes loading / forbidden / unauthorized states. */
export function useApi<T>(url: string, key: string): ApiResult<T> {
  const [result, setResult] = useState<ApiResult<T>>({ status: 'loading' });
  const load = useCallback(() => callApi<T>('GET', url), [url]);
  useEffect(() => {
    let alive = true;
    setResult({ status: 'loading' });
    load().then((r) => alive && setResult(r));
    return () => {
      alive = false;
    };
  }, [load, key]);
  return result;
}
