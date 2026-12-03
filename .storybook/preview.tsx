import type { Decorator, Loader, Preview } from '@storybook/react-vite';
import { setupWorker } from 'msw/browser';
import { PermissionPreviewProvider } from 'permission-preview/react';
import { handlers, store } from '../example/src/mocks';
import { permissions, type Role } from '../example/src/permissions';
import type { Scenario } from 'permission-preview';
import '../example/src/styles.css';

let started: Promise<unknown> | undefined;
const mswLoader: Loader = async () => {
  started ??= setupWorker(...handlers).start({
    serviceWorker: { url: './mockServiceWorker.js' },
    onUnhandledFrame: 'bypass',
    quiet: true,
  });
  await started;
};

/** Toolbar globals drive the same store the MSW handlers read. */
const withPermissionPreview: Decorator = (Story, ctx) => {
  store.setRole((ctx.parameters.role ?? ctx.globals.role ?? 'editor') as Role);
  store.setScenario((ctx.parameters.scenario ?? ctx.globals.scenario ?? 'normal') as Scenario);
  return (
    <PermissionPreviewProvider config={permissions} store={store}>
      <div key={`${store.getState().role}:${store.getState().scenario}`} style={{ padding: 16 }}>
        <Story />
      </div>
    </PermissionPreviewProvider>
  );
};

const preview: Preview = {
  loaders: [mswLoader],
  decorators: [withPermissionPreview],
  globalTypes: {
    role: {
      description: 'Previewed role',
      toolbar: {
        title: 'Role',
        icon: 'user',
        dynamicTitle: true,
        items: permissions.roleIds.map((id) => ({ value: id, title: permissions.roles[id].label })),
      },
    },
    scenario: {
      description: 'API scenario',
      toolbar: {
        title: 'API',
        icon: 'transfer',
        dynamicTitle: true,
        items: [
          { value: 'normal', title: 'Normal API' },
          { value: 'loading', title: 'Loading' },
          { value: 'unauthorized', title: 'Unauthorized (401)' },
        ],
      },
    },
  },
  initialGlobals: { role: 'editor', scenario: 'normal' },
};
export default preview;
