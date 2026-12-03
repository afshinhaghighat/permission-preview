export const SNIPPETS = [
  {
    name: 'permissions.ts',
    code: `import { definePermissions } from 'permission-preview';

export const permissions = definePermissions({
  roles: {
    editor: { label: 'Editor' },
    support: { label: 'Support staff' },
    guest: { label: 'Guest' },
  },
  capabilities: {
    'doc.edit': { label: 'Edit' },
    'doc.delete': { label: 'Delete' },
  },
  // What each role SEES
  matrix: {
    editor: {
      'doc.edit': 'enabled',
      'doc.delete': { state: 'disabled', reason: 'Only admins can delete.' },
    },
    support: { 'doc.edit': 'enabled' },
    guest: {}, // anything unlisted is hidden
  },
  // What the API ANSWERS (independent of the UI)
  endpoints: {
    'PATCH /api/documents/:id': {
      response: { body: { saved: true } },
      forbidden: { support: { status: 403, body: { error: 'support_read_only' } } },
    },
  },
});`,
  },
  {
    name: 'mocks.ts',
    code: `import { createPreviewStore } from 'permission-preview';
import { createHandlers } from 'permission-preview/msw';
import { permissions } from './permissions';

// One store drives both the UI and the mocked API
export const store = createPreviewStore(permissions);
export const handlers = createHandlers(permissions, { store });`,
  },
  {
    name: 'main.tsx',
    code: `import { PermissionPreviewProvider, RoleSwitcher } from 'permission-preview/react';

if (import.meta.env.DEV) {
  const { setupWorker } = await import('msw/browser');
  await setupWorker(...handlers).start();
}

root.render(
  <PermissionPreviewProvider config={permissions} store={store}>
    <App />
    <RoleSwitcher /> {/* renders nothing in production */}
  </PermissionPreviewProvider>,
);`,
  },
  {
    name: 'Toolbar.tsx',
    code: `import { Can } from 'permission-preview/react';

export function Toolbar() {
  return (
    <Can capability="doc.delete">
      {({ allowed, reason }) => (
        <>
          <button disabled={!allowed} aria-describedby="why">Delete</button>
          {reason && <small id="why">{reason}</small>}
        </>
      )}
    </Can>
  );
}`,
  },
];
