// Keeps the README quickstart honest: same config, same expected table.
import { describe, expect, it } from 'vitest';
import { definePermissions, getPermission, resolveEndpoint } from '../src/core';

const permissions = definePermissions({
  roles: {
    editor: { label: 'Editor' },
    support: { label: 'Support staff', description: 'Read-only access to customer data.' },
    guest: { label: 'Guest' },
  },
  capabilities: {
    'doc.edit': { label: 'Edit' },
    'doc.delete': { label: 'Delete' },
    'audit.view': { label: 'View audit log' },
  },
  matrix: {
    editor: {
      'doc.edit': 'enabled',
      'doc.delete': { state: 'disabled', reason: 'Only workspace admins can delete documents.' },
    },
    support: { 'doc.edit': 'enabled', 'audit.view': 'enabled' },
    guest: {},
  },
  endpoints: {
    'GET /api/documents/:id/audit': { allow: ['support'], response: { body: [] } },
    'PATCH /api/documents/:id': {
      response: ({ params }) => ({ body: { id: params.id, saved: true } }),
      forbidden: {
        guest: true,
        support: { status: 403, body: { error: 'support_read_only', message: 'Support is read-only.' } },
      },
    },
  },
});

const ui = (role: 'editor' | 'support' | 'guest') => ({
  edit: getPermission(permissions, role, 'doc.edit').state,
  del: getPermission(permissions, role, 'doc.delete'),
});
const api = (role: 'editor' | 'support' | 'guest', method: string, pathname: string) => {
  const o = resolveEndpoint(permissions, { role, method, pathname });
  return 'status' in o ? [o.status, o.body] : o.kind;
};

describe('README expected result table', () => {
  it('Editor', () => {
    expect(ui('editor')).toEqual({
      edit: 'enabled',
      del: { state: 'disabled', allowed: false, reason: 'Only workspace admins can delete documents.' },
    });
    expect(api('editor', 'PATCH', '/api/documents/1')).toEqual([200, { id: '1', saved: true }]);
    expect(api('editor', 'GET', '/api/documents/1/audit')).toMatchObject([403, { error: 'forbidden' }]);
  });
  it('Support staff', () => {
    expect(ui('support')).toMatchObject({ edit: 'enabled', del: { state: 'hidden' } });
    expect(api('support', 'PATCH', '/api/documents/1')).toMatchObject([403, { error: 'support_read_only' }]);
    expect(api('support', 'GET', '/api/documents/1/audit')).toEqual([200, []]);
  });
  it('Guest', () => {
    expect(ui('guest')).toMatchObject({ edit: 'hidden', del: { state: 'hidden' } });
    expect(api('guest', 'PATCH', '/api/documents/1')).toMatchObject([403, { error: 'forbidden' }]);
    expect(api('guest', 'GET', '/api/documents/1/audit')).toMatchObject([403, { error: 'forbidden' }]);
  });
  it('Unauthorized scenario answers 401 for every role', () => {
    for (const role of ['editor', 'support', 'guest'] as const) {
      expect(
        resolveEndpoint(permissions, { role, method: 'PATCH', pathname: '/api/documents/1', scenario: 'unauthorized' }),
      ).toMatchObject({ status: 401 });
    }
  });
});
