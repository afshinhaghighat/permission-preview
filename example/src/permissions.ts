import { definePermissions } from 'permission-preview';

export const DOC = {
  id: 'q3-roadmap',
  title: 'Q3 roadmap',
  status: 'draft',
  updatedAt: '2026-11-28T10:12:00Z',
  body: 'Ship the billing revamp, migrate search to the new index and run two onboarding experiments.',
};

/**
 * One source of truth for the demo: which controls each role sees (matrix)
 * and what the fixture API answers (endpoints). The two are deliberately
 * independent: support staff see an enabled "Edit" button, but the API still
 * answers 403 so you can preview the forbidden state.
 */
export const permissions = definePermissions({
  roles: {
    admin: { label: 'Admin', description: 'Full access, including delete.' },
    editor: { label: 'Editor', description: 'Writes and publishes documents.' },
    support: { label: 'Support staff', description: 'Read-only access to customer data.' },
    guest: { label: 'Guest', description: 'Anonymous visitor with a share link.' },
  },
  capabilities: {
    'doc.view': { label: 'View document' },
    'doc.edit': { label: 'Edit' },
    'doc.comment': { label: 'Comment' },
    'doc.publish': { label: 'Publish' },
    'doc.delete': { label: 'Delete' },
    'audit.view': { label: 'View audit log' },
  },
  matrix: {
    admin: {
      'doc.view': 'enabled',
      'doc.edit': 'enabled',
      'doc.comment': 'enabled',
      'doc.publish': 'enabled',
      'doc.delete': 'enabled',
      'audit.view': 'enabled',
    },
    editor: {
      'doc.view': 'enabled',
      'doc.edit': 'enabled',
      'doc.comment': 'enabled',
      'doc.publish': 'enabled',
      'doc.delete': { state: 'disabled', reason: 'Only workspace admins can delete documents.' },
    },
    support: {
      'doc.view': 'enabled',
      'audit.view': 'enabled',
      'doc.edit': 'enabled',
      'doc.comment': { state: 'disabled', reason: 'Support staff cannot comment on customer documents.' },
    },
    guest: {
      'doc.view': 'enabled',
      'doc.comment': { state: 'disabled', reason: 'Sign in to join the discussion.' },
    },
  },
  endpoints: {
    'GET /api/documents/:id': { response: { body: DOC, delay: 250 } },
    'GET /api/documents/:id/audit': {
      allow: ['admin', 'support'],
      response: {
        body: [
          { at: '2026-11-28T10:12:00Z', actor: 'dana@example.com', action: 'edited' },
          { at: '2026-11-27T16:40:00Z', actor: 'lee@example.com', action: 'created' },
        ],
      },
    },
    'PATCH /api/documents/:id': {
      response: ({ params }) => ({ body: { ...DOC, id: params.id, updatedAt: new Date().toISOString() } }),
      forbidden: {
        guest: true,
        support: {
          status: 403,
          body: {
            error: 'support_read_only',
            message: 'Support staff have read-only access to customer documents.',
          },
        },
      },
    },
    'POST /api/documents/:id/comments': {
      allow: ['admin', 'editor'],
      response: { status: 201, body: { id: 'c_1', text: 'Looks good!' } },
    },
    'POST /api/documents/:id/publish': {
      allow: ['admin', 'editor'],
      response: { body: { ...DOC, status: 'published' } },
    },
    'DELETE /api/documents/:id': { allow: ['admin'], response: { status: 200, body: { deleted: true } } },
  },
  defaultRole: 'editor',
});

export type Role = keyof typeof permissions.roles;
export type Capability = keyof typeof permissions.capabilities;
