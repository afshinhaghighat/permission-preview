import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setupWorker } from 'msw/browser';
import { PermissionPreviewProvider } from 'permission-preview/react';
import { App } from './App';
import { handlers, store } from './mocks';
import { permissions } from './permissions';
import './styles.css';

async function start() {
  // The demo always mocks. In your own app, gate this on import.meta.env.DEV.
  await setupWorker(...handlers).start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledFrame: 'bypass',
    quiet: true,
  });
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PermissionPreviewProvider config={permissions} store={store}>
        <App />
      </PermissionPreviewProvider>
    </StrictMode>,
  );
}
start();
