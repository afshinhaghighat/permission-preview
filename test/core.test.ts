import { describe, expect, it } from 'vitest';
import {
  createPreviewStore,
  definePermissions,
  describeMatrix,
  getPermission,
  matchPath,
  resolveEndpoint,
} from '../src/core';
import { permissions } from '../example/src/permissions';

describe('definePermissions', () => {
  it('rejects unknown roles, capabilities and states', () => {
    const base = { roles: { a: { label: 'A' } }, capabilities: { x: { label: 'X' } } };
    expect(() => definePermissions({ ...base, matrix: { b: {} } as never })).toThrow(/unknown role "b"/);
    expect(() => definePermissions({ ...base, matrix: { a: { y: 'enabled' } } as never })).toThrow(
      /unknown capability "y"/,
    );
    expect(() => definePermissions({ ...base, matrix: { a: { x: 'nope' as never } } })).toThrow(/invalid state/);
    expect(() =>
      definePermissions({ ...base, matrix: { a: {} }, endpoints: { 'GETT/x': { response: {} } } }),
    ).toThrow(/must look like/);
  });

  it('fails closed: missing cells are hidden unless a capability default is set', () => {
    const cfg = definePermissions({
      roles: { a: { label: 'A' } },
      capabilities: { x: { label: 'X' }, y: { label: 'Y', default: { state: 'disabled', reason: 'Soon' } } },
      matrix: { a: {} },
    });
    expect(getPermission(cfg, 'a', 'x')).toEqual({ state: 'hidden', allowed: false });
    expect(getPermission(cfg, 'a', 'y')).toEqual({ state: 'disabled', allowed: false, reason: 'Soon' });
  });
});

describe('example matrix (acceptance)', () => {
  it('editor → guest changes visible actions', () => {
    expect(getPermission(permissions, 'editor', 'doc.edit').state).toBe('enabled');
    expect(getPermission(permissions, 'guest', 'doc.edit').state).toBe('hidden');
    expect(getPermission(permissions, 'editor', 'doc.delete')).toMatchObject({
      state: 'disabled',
      reason: 'Only workspace admins can delete documents.',
    });
  });

  it('support keeps read actions while a restricted write returns the configured forbidden state', () => {
    expect(getPermission(permissions, 'support', 'audit.view').allowed).toBe(true);
    const read = resolveEndpoint(permissions, { role: 'support', method: 'GET', pathname: '/api/documents/q3/audit' });
    expect(read).toMatchObject({ kind: 'ok', status: 200 });
    const write = resolveEndpoint(permissions, { role: 'support', method: 'PATCH', pathname: '/api/documents/q3' });
    expect(write).toMatchObject({
      kind: 'forbidden',
      status: 403,
      body: { error: 'support_read_only' },
    });
  });

  it('describeMatrix lists every role × capability', () => {
    expect(describeMatrix(permissions)).toHaveLength(4 * 6);
  });
});

describe('resolveEndpoint', () => {
  it('scenarios win over roles', () => {
    const req = { role: 'admin' as const, method: 'get', pathname: '/api/documents/1' };
    expect(resolveEndpoint(permissions, { ...req, scenario: 'loading' })).toEqual({ kind: 'loading' });
    expect(resolveEndpoint(permissions, { ...req, scenario: 'unauthorized' })).toMatchObject({
      kind: 'unauthorized',
      status: 401,
    });
  });

  it('applies allow lists and default forbidden body', () => {
    expect(
      resolveEndpoint(permissions, { role: 'editor', method: 'DELETE', pathname: '/api/documents/1' }),
    ).toMatchObject({ kind: 'forbidden', status: 403, body: { error: 'forbidden' } });
    expect(
      resolveEndpoint(permissions, { role: 'admin', method: 'DELETE', pathname: '/api/documents/1' }),
    ).toMatchObject({ kind: 'ok', body: { deleted: true } });
  });

  it('passes params to response functions and reports unmatched', () => {
    const out = resolveEndpoint(permissions, { role: 'editor', method: 'PATCH', pathname: '/api/documents/abc' });
    expect(out).toMatchObject({ kind: 'ok', body: { id: 'abc' } });
    expect(resolveEndpoint(permissions, { role: 'editor', method: 'GET', pathname: '/nope' })).toEqual({
      kind: 'unmatched',
    });
  });

  it('matchPath handles params, wildcards and trailing slashes', () => {
    expect(matchPath('/a/:id', '/a/x%20y/')).toEqual({ id: 'x y' });
    expect(matchPath('/a/*/c', '/a/b/c')).toEqual({});
    expect(matchPath('/a/:id', '/a/b/c')).toBeNull();
  });
});

describe('createPreviewStore', () => {
  it('persists, notifies and validates', () => {
    localStorage.clear();
    const store = createPreviewStore(permissions, { storageKey: 't' });
    expect(store.getState()).toEqual({ role: 'editor', scenario: 'normal' });
    const seen: string[] = [];
    const off = store.subscribe((s) => seen.push(`${s.role}/${s.scenario}`));
    store.setRole('guest');
    store.setScenario('unauthorized');
    off();
    expect(seen).toEqual(['guest/normal', 'guest/unauthorized']);
    expect(createPreviewStore(permissions, { storageKey: 't' }).getState().role).toBe('guest');
    expect(() => store.setRole('nobody' as never)).toThrow(/unknown role/);
  });

  it('reads ?role= and ?scenario= from the URL', () => {
    window.history.replaceState(null, '', '/?role=support&scenario=loading');
    const store = createPreviewStore(permissions, { storageKey: false });
    expect(store.getState()).toEqual({ role: 'support', scenario: 'loading' });
    window.history.replaceState(null, '', '/');
  });
});
