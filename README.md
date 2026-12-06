# permission-preview

[![CI](https://github.com/afshinhaghighat/permission-preview/actions/workflows/ci.yml/badge.svg)](https://github.com/afshinhaghighat/permission-preview/actions/workflows/ci.yml)
[![Deploy demo](https://github.com/afshinhaghighat/permission-preview/actions/workflows/pages.yml/badge.svg)](https://afshinhaghighat.github.io/permission-preview/)
[![License: MIT](https://img.shields.io/github/license/afshinhaghighat/permission-preview)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/types-TypeScript-3178c6)](./src)
<!-- Add the npm version badge back after the first `npm publish`:
[![npm](https://img.shields.io/npm/v/permission-preview)](https://www.npmjs.com/package/permission-preview) -->

**Preview one React frontend as several roles, using development fixtures.**

Pick "Editor", "Support staff" or "Guest" from a small dev-only panel and the same page re-renders with
that role's hidden, disabled and enabled controls, while the mocked API (via [MSW](https://mswjs.io))
answers exactly as it would for that role, including `403 Forbidden`, `401 Unauthorized` and
never-ending loading states.

**[Live demo](https://afshinhaghighat.github.io/permission-preview/)** ·
**[Storybook](https://afshinhaghighat.github.io/permission-preview/storybook/)** ·
**[API reference](./docs/reference.md)** ·
**[Changelog](./CHANGELOG.md)**

[![permission-preview demo: see your app through every role's eyes](./docs/assets/hero-montserrat.png)](https://afshinhaghighat.github.io/permission-preview/)

## Why

Role-based UIs are hard to review. To check what a guest sees you usually need a second account, a
seeded database and a backend that agrees with your frontend. Bugs slip through in the gaps:

- a button that is visible to a role the server will reject,
- a disabled control with no explanation,
- a 401 or 403 screen nobody has ever looked at because it is hard to trigger.

`permission-preview` puts all of that in one typed fixture file. One matrix describes what every role
**sees**; a separate section describes what the API **answers**. Keeping the two independent is the
point: you can preview the case where the UI says "yes" and the server says "no".

## Demo tour

The [live demo](https://afshinhaghighat.github.io/permission-preview/) shows every capability on one page.

**1. Playground.** Pick a role and an API scenario. A mock product re-renders with that role's controls, and the
inspector shows each mocked response. Here support staff can see **Edit**, but the API still answers `403`, and
**Comment** is disabled with its reason:

![Playground previewed as Support staff](./docs/assets/playground-montserrat.png)

**2. All roles side by side.** Each card renders the same toolbar through its own provider and store:

![Four roles side by side](./docs/assets/roles-at-a-glance-2026-12.png)

**3. Role matrix.** The whole fixture file as a table; click a column to preview that role:

![Role matrix](./docs/assets/role-matrix-2026-12.png)

It also covers the loading and `401` scenarios, shareable `?role=&scenario=` links, the floating dev-only
switcher kept in sync with the in-page controls, and the four-file setup with copyable code.

## Features

- **Typed role × capability matrix**: each cell is `enabled`, `disabled` (with an optional visible reason) or `hidden`. Typos in role or capability names fail at compile time and at load time; missing cells fail closed (`hidden`).
- **Fixture API outcomes, independent of the UI**: per-endpoint `allow` lists, per-role custom forbidden responses, latency and route params.
- **Role-independent scenarios**: `loading` (requests hang) and `unauthorized` (401) for any role, so error screens can be demonstrated on their own.
- **Dev-only role switcher**: a floating panel that renders nothing in production builds unless you opt in.
- **Shareable state**: the role and scenario persist in `localStorage` and can be set with `?role=guest&scenario=unauthorized`, which is handy for links in pull requests.
- **Works with your stack**: framework-agnostic core, React bindings, MSW adapter, Storybook decorator recipe and Playwright-friendly selectors. ESM + CJS + `.d.ts`, zero runtime dependencies.

## Install

```bash
npm install --save-dev permission-preview msw
# or: pnpm add -D permission-preview msw   /   yarn add -D permission-preview msw
```

`react` (18 or 19) and `msw` (2 or later) are optional peer dependencies: install React for the
components and MSW for the fixture API. If you have not used MSW in the browser before, copy its worker
into your public folder once:

```bash
npx msw init public/ --save
```

## Quickstart

### 1. Describe roles, the matrix and the fixture API

```ts
// src/dev/permissions.ts
import { definePermissions } from 'permission-preview';

export const permissions = definePermissions({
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
  // What each role SEES.
  matrix: {
    editor: {
      'doc.edit': 'enabled',
      'doc.delete': { state: 'disabled', reason: 'Only workspace admins can delete documents.' },
    },
    support: { 'doc.edit': 'enabled', 'audit.view': 'enabled' },
    guest: {}, // everything not listed is hidden
  },
  // What the API ANSWERS, configured independently.
  endpoints: {
    'GET /api/documents/:id/audit': { allow: ['support'], response: { body: [] } },
    'PATCH /api/documents/:id': {
      response: ({ params }) => ({ body: { id: params.id, saved: true } }),
      forbidden: {
        guest: true, // uses the default 403 body
        support: { status: 403, body: { error: 'support_read_only', message: 'Support is read-only.' } },
      },
    },
  },
});
```

### 2. Share one store between React and MSW

```ts
// src/dev/mocks.ts
import { createPreviewStore } from 'permission-preview';
import { createHandlers } from 'permission-preview/msw';
import { permissions } from './permissions';

export const store = createPreviewStore(permissions);
export const handlers = createHandlers(permissions, { store });
```

### 3. Start the worker in development and render the switcher

```tsx
// src/main.tsx
import { createRoot } from 'react-dom/client';
import { PermissionPreviewProvider, RoleSwitcher } from 'permission-preview/react';
import { permissions } from './dev/permissions';
import { store, handlers } from './dev/mocks';
import { App } from './App';

async function enableMocks() {
  if (!import.meta.env.DEV) return; // never ship fixtures to production
  const { setupWorker } = await import('msw/browser');
  await setupWorker(...handlers).start({ onUnhandledFrame: 'bypass' });
}

enableMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <PermissionPreviewProvider config={permissions} store={store}>
      <App />
      <RoleSwitcher /> {/* renders nothing in production builds */}
    </PermissionPreviewProvider>,
  );
});
```

### 4. Gate controls by capability

```tsx
import { Can, usePermission } from 'permission-preview/react';

export function Toolbar() {
  const del = usePermission('doc.delete');
  return (
    <>
      <Can capability="doc.edit">
        <button onClick={save}>Edit</button>
      </Can>

      {del.state !== 'hidden' && (
        <>
          <button disabled={!del.allowed} aria-describedby="delete-reason">Delete</button>
          {del.reason && <small id="delete-reason">{del.reason}</small>}
        </>
      )}
    </>
  );
}
```

### Expected result

Run your dev server and open the page:

| Selected role | Edit | Delete | `PATCH /api/documents/1` | `GET …/audit` |
| --- | --- | --- | --- | --- |
| Editor | visible, enabled | visible, disabled, shows *"Only workspace admins can delete documents."* | `200 {"id":"1","saved":true}` | `403 {"error":"forbidden",…}` |
| Support staff | visible, enabled | hidden | `403 {"error":"support_read_only",…}` | `200 []` |
| Guest | hidden | hidden | `403 {"error":"forbidden",…}` | `403` |

Switch **API scenario** to *Unauthorized* and every mocked endpoint answers `401` for every role; switch
to *Loading* and they never resolve, so you can review spinners and skeletons.

## Run the example locally

The repository contains the full demo app shown above (`example/`).

```bash
git clone https://github.com/afshinhaghighat/permission-preview.git
cd permission-preview
npm install
npm run dev          # demo app at http://localhost:5173
npm run storybook    # Storybook at http://localhost:6006
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests (Vitest) for the core, React bindings and MSW handlers |
| `npm run test:e2e` | Playwright acceptance tests against the production demo build |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run build` | Builds the package into `dist/` (ESM, CJS, types) |
| `npm run smoke:install` | Packs the library and installs it into a clean consumer project |
| `npm run build:demo` | Builds the demo for GitHub Pages into `dist-demo/` |

## How it works

```
             ┌──────────────────────────── permissions.ts ────────────────────────────┐
             │  roles  ·  capabilities  ·  matrix (UI)  ·  endpoints (API fixtures)   │
             └───────────────┬───────────────────────────────────────┬───────────────┘
                             │                                       │
     getPermission(role, cap)│                                       │resolveEndpoint(role, scenario, req)
                             ▼                                       ▼
   <Can> / usePermission ◄── PreviewStore { role, scenario } ──► createHandlers() (MSW)
                             ▲
                     <RoleSwitcher> · ?role= · localStorage
```

1. `definePermissions` validates the config once and keeps role and capability ids as literal types.
2. `createPreviewStore` holds the active role and scenario. React subscribes with `useSyncExternalStore`; the MSW handlers read it on every request.
3. `getPermission` turns a matrix cell into `{ state, allowed, reason }`.
4. `resolveEndpoint` decides each fixture response: scenario `loading` → scenario `unauthorized` → per-role `forbidden` → `allow` list → success fixture.

## Security note: this is a preview, not authorization

Everything here runs in the browser and is meant for **development, review and tests**. Hiding a button
is not access control. The server must authorize every request on its own; `permission-preview` helps you
see what the UI does when it does. See [Server authorization boundary](./docs/reference.md#server-authorization-boundary).

## Documentation

- [API reference](./docs/reference.md): role matrix, fixture setup, development-only usage, Storybook and Playwright recipes, server boundary.
- [Acceptance checks](./docs/reference.md#reproducing-the-acceptance-checks): how to reproduce them.
- [Known limitations](./docs/reference.md#known-limitations)

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck && npm test && npm run test:e2e`
before opening a PR.

## Changelog and versions

Every merged change is logged in [CHANGELOG.md](CHANGELOG.md), and each version is tagged with a [GitHub release](https://github.com/afshinhaghighat/permission-preview/releases). Fixes are patch releases and new features are minor releases; while the version is 0.x, a breaking change is a minor release marked **Breaking:** in the changelog. Each pull request adds a changeset (`npx changeset`); see [RELEASING.md](RELEASING.md).

## License

[MIT](./LICENSE) © [Afshin Haghighatnia](https://afshin.dev)
