# permission-preview reference

- [Concepts](#concepts)
- [Role matrix](#role-matrix)
- [Fixture setup (endpoints)](#fixture-setup-endpoints)
- [Scenarios: loading and unauthorized](#scenarios-loading-and-unauthorized)
- [Preview store](#preview-store)
- [React API](#react-api)
- [MSW adapter](#msw-adapter)
- [Development-only usage](#development-only-usage)
- [Storybook](#storybook)
- [Playwright and other tests](#playwright-and-other-tests)
- [Server authorization boundary](#server-authorization-boundary)
- [Reproducing the acceptance checks](#reproducing-the-acceptance-checks)
- [Known limitations](#known-limitations)

## Concepts

| Term | Meaning |
| --- | --- |
| **Role** | A persona you want to preview, such as `editor`, `support` or `guest`. |
| **Capability** | Something the UI can offer, such as `doc.edit`. Name them after user actions, not endpoints. |
| **Matrix** | For every role × capability: `enabled`, `disabled` (optionally with a reason) or `hidden`. Drives the UI. |
| **Endpoint fixture** | What the mocked API answers for `METHOD /path`, per role. Drives MSW. Independent from the matrix. |
| **Scenario** | A global switch, `normal`, `loading` or `unauthorized`, that overrides every endpoint for every role. |

Entry points:

| Import | Contents | Needs |
| --- | --- | --- |
| `permission-preview` | `definePermissions`, `getPermission`, `describeMatrix`, `resolveEndpoint`, `createPreviewStore`, `matchPath`, `isDevelopment`, types | nothing |
| `permission-preview/react` | `PermissionPreviewProvider`, `usePermission`, `useRole`, `useScenario`, `Can`, `RoleSwitcher` | `react` ≥ 18 |
| `permission-preview/msw` | `createHandlers` | `msw` ≥ 2 |

## Role matrix

```ts
definePermissions({
  roles: Record<RoleId, { label: string; description?: string }>,
  capabilities: Record<CapId, { label: string; description?: string; default?: MatrixCell }>,
  matrix: Record<RoleId, Partial<Record<CapId, MatrixCell>>>,
  endpoints?: Record<'METHOD /path', EndpointDefinition>,
  defaultRole?: RoleId,              // first role if omitted
  forbiddenResponse?: FixtureResponse,   // default: 403 { error: 'forbidden', message }
  unauthorizedResponse?: FixtureResponse, // default: 401 { error: 'unauthorized', message }
});

type MatrixCell = 'enabled' | 'disabled' | 'hidden' | { state: …; reason?: string };
```

Rules:

- **Fail closed.** A cell that is not listed uses the capability's `default`, and `hidden` if there is none.
- **Validated at load.** Unknown roles or capabilities in `matrix` or `endpoints`, invalid states and malformed endpoint keys throw immediately with a message that names the bad entry.
- **Typed.** Role and capability ids are inferred as string literal unions from `roles` and `capabilities`, so `getPermission(config, 'nobody', 'doc.edit')` is a compile error.

Reading the matrix:

```ts
getPermission(config, 'editor', 'doc.delete');
// → { state: 'disabled', allowed: false, reason: 'Only workspace admins can delete documents.' }

describeMatrix(config);
// → [{ role: 'admin', capability: 'doc.view', state: 'enabled', allowed: true }, …]
```

`describeMatrix` is useful for rendering a matrix table (see the demo's *Role matrix* tab) and for snapshot
tests that flag any permission change in code review.

### Hidden vs disabled

| State | Use it when | Recommended rendering |
| --- | --- | --- |
| `enabled` | The role can do it. | Normal control. |
| `disabled` | The role can see the action exists but cannot use it now, and can do something about it (upgrade, ask an admin, sign in). | `disabled` control **plus a visible reason** linked with `aria-describedby`. Do not rely on `title` tooltips; they are not accessible on touch or keyboard. |
| `hidden` | The action is irrelevant or must not be advertised to this role. | Do not render it. |

## Fixture setup (endpoints)

```ts
interface EndpointDefinition {
  response: FixtureResponse | ((ctx: { role; params; method; path }) => FixtureResponse);
  allow?: RoleId[];                                  // everyone else gets forbiddenResponse
  forbidden?: Partial<Record<RoleId, true | FixtureResponse>>; // true → forbiddenResponse
}

interface FixtureResponse {
  status?: number;                 // 200 for response, 403 for forbidden, 401 for unauthorized
  body?: unknown;                  // sent as JSON
  headers?: Record<string, string>;
  delay?: number;                  // ms
}
```

Keys are `"METHOD /path"`; paths support `:params` and `*` segments. Each request is resolved in this order:

1. Scenario `loading` → never responds.
2. Scenario `unauthorized` → `unauthorizedResponse`.
3. `forbidden[role]` → that response (merged over `forbiddenResponse`).
4. `allow` set and role not in it → `forbiddenResponse`.
5. `response` (a function receives route `params`).

Unmatched requests fall through to the network (or to your other MSW handlers).

**Why endpoints do not follow the matrix automatically:** the most valuable preview is the mismatch. In the
demo, support staff see an enabled **Edit** button but the API returns
`403 { error: 'support_read_only' }`. That lets you design the forbidden state, and it documents a real
backend rule the UI does not know about yet. If you want the API to mirror the matrix, list the same roles
in `allow`.

Every mocked response carries an `x-permission-preview: <kind>; role=<role>` header so you can spot fixture
responses in DevTools.

## Scenarios: loading and unauthorized

Scenarios are separate from roles on purpose, so an error or loading screen can be demonstrated for any role:

| Scenario | Effect on every configured endpoint |
| --- | --- |
| `normal` | Role-based fixtures as configured. |
| `loading` | Requests stay pending (`delay('infinite')`), for spinners and skeletons. |
| `unauthorized` | `401` with `unauthorizedResponse`, for session-expired screens. |

Set it from the switcher, with `store.setScenario('unauthorized')`, or with `?scenario=unauthorized`.

## Preview store

```ts
const store = createPreviewStore(config, {
  storageKey: 'permission-preview', // or false to disable localStorage
  readUrl: true,                    // read ?role= and ?scenario= on start
  initialRole: 'editor',
  initialScenario: 'normal',
});

store.getState();          // { role, scenario }
store.setRole('guest');    // throws on unknown roles
store.setScenario('loading');
const off = store.subscribe((state) => …);
```

Start-up precedence: URL → `initial*` options → `localStorage` → `defaultRole` / `normal`.

Share **one** store between the React provider and `createHandlers`; that is what keeps the UI and the API in
sync when the role changes.

## React API

```tsx
<PermissionPreviewProvider config={config} store={store}>…</PermissionPreviewProvider>
```
If `store` is omitted the provider creates one, which is fine when you do not mock the API.

| API | Returns / renders |
| --- | --- |
| `usePermission(cap)` | `{ state, allowed, reason? }` for the active role. |
| `useRole()` | `[role, setRole]`. Pass a type argument for literal types: `useRole<Role>()`. |
| `useScenario()` | `[scenario, setScenario]`. |
| `<Can capability fallback?>` | Renders children unless the capability is `hidden`. Children can be a function `(permission) => node` to wire `disabled` and the reason. |
| `<RoleSwitcher enabled? showScenario? placement? className? style?>` | Floating "Preview as" panel. `placement`: `bottom-right` (default), `bottom-left`, `top-right`, `top-left`, `inline`. |

Accessible pattern for a disabled action with a reason:

```tsx
<Can capability="doc.delete">
  {({ allowed, reason }) => (
    <>
      <button disabled={!allowed} aria-describedby={reason ? 'delete-reason' : undefined}>Delete</button>
      {reason && <small id="delete-reason">{reason}</small>}
    </>
  )}
</Can>
```

The switcher is a labelled region (`aria-label="Permission preview"`) with labelled `Role` and
`API scenario` selects, so tests can drive it with role-based queries.

## MSW adapter

```ts
import { createHandlers } from 'permission-preview/msw';

const handlers = createHandlers(config, {
  store,                                   // required
  baseUrl: 'https://api.example.com/v1',   // optional prefix for every endpoint path
});

// Browser
import { setupWorker } from 'msw/browser';
await setupWorker(...handlers).start({ onUnhandledFrame: 'bypass' });

// Node / Vitest / Jest
import { setupServer } from 'msw/node';
const server = setupServer(...handlers);
```

The handlers are ordinary MSW handlers: combine them with your own, put yours first to override one.

## Development-only usage

The preview is a development and review tool. Keep it out of production:

1. **Mocks:** start the MSW worker only when `import.meta.env.DEV` (Vite), `process.env.NODE_ENV === 'development'` (webpack, Next.js) or behind your own preview flag, and import `msw/browser` dynamically so it is not bundled.
2. **Switcher:** `<RoleSwitcher />` returns `null` when `process.env.NODE_ENV === 'production'`. Bundlers replace that expression at build time, so the panel's markup is dropped from production output. Pass `enabled` to force it on, for example on a staging or demo deployment, as the live demo does.
3. **Real role in production:** in production your app should get the role from the real session. A common pattern is to pass a store seeded from the session, or to call your own permission function and use `permission-preview` only in development and Storybook.

## Storybook

The repository's `.storybook/preview.tsx` is a complete recipe. In short:

```tsx
// .storybook/preview.tsx
const withPermissionPreview: Decorator = (Story, ctx) => {
  store.setRole(ctx.parameters.role ?? ctx.globals.role ?? 'editor');
  store.setScenario(ctx.parameters.scenario ?? ctx.globals.scenario ?? 'normal');
  return (
    <PermissionPreviewProvider config={permissions} store={store}>
      <Story />
    </PermissionPreviewProvider>
  );
};

export default {
  loaders: [async () => { await setupWorker(...handlers).start({ quiet: true }); }],
  decorators: [withPermissionPreview],
  globalTypes: { role: { toolbar: { items: permissions.roleIds } } /* … */ },
};
```

Pin a story to a role with `parameters: { role: 'guest' }` or to a scenario with
`parameters: { scenario: 'unauthorized' }`. Remember `staticDirs` must serve `mockServiceWorker.js`.

## Playwright and other tests

- Open a page as a role with `page.goto('/?role=support&scenario=normal')`.
- Or drive the switcher: `page.getByRole('region', { name: 'Permission preview' }).getByLabel('Role').selectOption('guest')`.
- In unit tests, skip the browser and assert on the config with `getPermission`, `resolveEndpoint` and `describeMatrix`, or use `setupServer(...createHandlers(config, { store }))`.

## Server authorization boundary

`permission-preview` never decides who may do what in production. Keep these boundaries:

- **The server is the authority.** Every request must be authorized on the server, whatever the UI shows. A hidden button is a UX choice, not a security control.
- **Fixtures describe expectations, not policy.** The matrix and endpoint fixtures are a model of what you believe the backend does. Keep them close to the real policy and review changes to them like code; `describeMatrix` snapshots help.
- **Do not ship fixtures.** Fixture bodies may contain realistic sample data. Keep `permissions.ts`, the MSW worker and the switcher out of production bundles (see [Development-only usage](#development-only-usage)).
- **Handle real 401/403 anyway.** The forbidden and unauthorized screens you build with the preview should be wired to real API responses too, because roles change while sessions are open.

## Reproducing the acceptance checks

From a clean checkout:

```bash
npm ci
npm run typecheck
npm test               # unit tests, including the README quickstart table
npm run test:e2e       # Playwright against the production demo build
npm run smoke:install  # pack → install in a clean consumer → ESM, CJS and types
```

| Acceptance criterion | Where it is checked |
| --- | --- |
| Changing from editor to guest updates visible actions | `e2e/acceptance.spec.ts` → *switching from editor to guest…*; `test/react.test.tsx` |
| The unauthorized screen can be demonstrated independently | `e2e/acceptance.spec.ts` → *the unauthorized screen…* (admin and guest) |
| Loading state from the mock service | `e2e/acceptance.spec.ts` → *the loading scenario…*; `test/msw.test.ts` |
| Support staff: read stays available, restricted write returns the configured forbidden state | `e2e/acceptance.spec.ts` → *support staff…*; `test/core.test.ts`; `test/msw.test.ts` |
| Documented quickstart works | `test/readme-quickstart.test.ts`; `scripts/smoke-install.sh` |

Manually, in the [live demo](https://afshinhaghighat.github.io/permission-preview/):

1. Choose **Editor**: Edit and Publish are enabled, Delete is disabled with its reason.
2. Choose **Guest**: Edit, Publish and Delete disappear, Comment is disabled with *"Sign in to join the discussion."*
3. Choose **Support staff**, click **View audit log** (200), then **Edit** (403 with the support message).
4. Set **API scenario** to *Unauthorized* for any role: the signed-out screen appears. *Loading* keeps the spinner up.

## Known limitations

- **REST only.** Endpoint fixtures cover HTTP method + path. GraphQL operations are not generated; write those MSW handlers yourself and read `store.getState().role` inside them.
- **One role at a time.** There is no side-by-side multi-role view in a single page; open several tabs with different `?role=` links instead (state is per tab once the URL sets it, but tabs share `localStorage`).
- **Matching is simple.** Paths support `:param` and `*` segments, not regular expressions or query string matching. The first matching endpoint wins.
- **React only for UI bindings.** The core is framework-agnostic, but only React components and hooks ship today.
- **CommonJS + MSW.** MSW ships as ESM only; requiring `permission-preview/msw` from CommonJS needs Node 20.19+ (`require(esm)`) or a bundler.
- **Not a security tool.** See [Server authorization boundary](#server-authorization-boundary).
