/**
 * permission-preview core: a framework-agnostic role/capability matrix plus
 * fixture API outcomes. Nothing here touches React or MSW, so you can use it
 * from tests, Storybook decorators, Node scripts or any UI framework.
 */

/** How a capability presents itself in the UI for a given role. */
export type CapabilityState = 'enabled' | 'disabled' | 'hidden';

/**
 * A matrix cell. Use a bare string for the common cases, or an object when
 * you want to show a visible reason next to a disabled (or hidden) control.
 */
export type MatrixCell =
  | CapabilityState
  | { state: CapabilityState; reason?: string };

/** Global simulation switch, independent from the selected role. */
export type Scenario = 'normal' | 'loading' | 'unauthorized';

export interface RoleDefinition {
  /** Human readable name shown in the role switcher. */
  label: string;
  /** Optional one-line description shown as a hint. */
  description?: string;
}

export interface CapabilityDefinition {
  label: string;
  description?: string;
  /**
   * State used when a role has no explicit matrix entry. Defaults to
   * `'hidden'` so that forgetting a cell fails closed.
   */
  default?: MatrixCell;
}

/** A fixture HTTP response. */
export interface FixtureResponse {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  /** Artificial latency in milliseconds. */
  delay?: number;
}

/**
 * Fixture outcome for one endpoint.
 *
 * API outcomes are configured independently from the UI matrix: a button can
 * be enabled for a role while the API still answers 403, which is exactly the
 * mismatch you want to preview before it reaches production.
 */
export interface EndpointDefinition<R extends string = string> {
  /** Successful fixture response (status defaults to 200). */
  response: FixtureResponse | ((ctx: EndpointContext<R>) => FixtureResponse);
  /**
   * Roles that receive a simulated forbidden response, either `true` (use
   * the config's `forbiddenResponse`) or a custom response for that role.
   */
  forbidden?: Partial<Record<R, true | FixtureResponse>>;
  /** Roles allowed to call the endpoint; everyone else gets forbidden. */
  allow?: readonly R[];
}

export interface EndpointContext<R extends string = string> {
  role: R;
  params: Record<string, string>;
  method: string;
  path: string;
}

export interface PermissionConfigInput<
  R extends string,
  C extends string,
> {
  roles: Record<R, RoleDefinition>;
  capabilities: Record<C, CapabilityDefinition>;
  matrix: Record<NoInfer<R>, Partial<Record<NoInfer<C>, MatrixCell>>>;
  /** Keys look like `"GET /api/docs/:id"`. */
  endpoints?: Record<string, EndpointDefinition<NoInfer<R>>>;
  /** Role selected when nothing is stored yet. Defaults to the first role. */
  defaultRole?: NoInfer<R>;
  /** Response used for `forbidden: { role: true }` and `allow` misses. */
  forbiddenResponse?: FixtureResponse;
  /** Response used while the `unauthorized` scenario is active. */
  unauthorizedResponse?: FixtureResponse;
}

export interface PermissionConfig<R extends string = string, C extends string = string>
  extends Required<Pick<PermissionConfigInput<R, C>, 'roles' | 'capabilities' | 'matrix'>> {
  endpoints: Record<string, EndpointDefinition<R>>;
  defaultRole: R;
  forbiddenResponse: FixtureResponse;
  unauthorizedResponse: FixtureResponse;
  roleIds: R[];
  capabilityIds: C[];
}

/** Result of looking up one capability for one role. */
export interface Permission {
  state: CapabilityState;
  /** `true` only when the control is visible and usable. */
  allowed: boolean;
  /** Reason to show next to a disabled control, if configured. */
  reason?: string;
}

export type EndpointOutcome =
  | { kind: 'ok'; status: number; body: unknown; headers: Record<string, string>; delay: number }
  | { kind: 'forbidden'; status: number; body: unknown; headers: Record<string, string>; delay: number }
  | { kind: 'unauthorized'; status: number; body: unknown; headers: Record<string, string>; delay: number }
  | { kind: 'loading' }
  | { kind: 'unmatched' };

export const DEFAULT_FORBIDDEN: FixtureResponse = {
  status: 403,
  body: { error: 'forbidden', message: 'Your role is not allowed to do this.' },
};

export const DEFAULT_UNAUTHORIZED: FixtureResponse = {
  status: 401,
  body: { error: 'unauthorized', message: 'Your session has expired. Sign in again.' },
};

const STATES: readonly CapabilityState[] = ['enabled', 'disabled', 'hidden'];

/**
 * Validate and normalise a permission config. Throws early (at module load)
 * when the matrix references unknown roles or capabilities, so typos never
 * silently become "hidden".
 */
export function definePermissions<R extends string, C extends string>(
  input: PermissionConfigInput<R, C>,
): PermissionConfig<R, C> {
  const roleIds = Object.keys(input.roles) as R[];
  const capabilityIds = Object.keys(input.capabilities) as C[];
  if (roleIds.length === 0) throw new Error('permission-preview: define at least one role.');

  for (const role of Object.keys(input.matrix)) {
    if (!(role in input.roles)) {
      throw new Error(`permission-preview: matrix references unknown role "${role}".`);
    }
    const row = input.matrix[role as R] ?? {};
    for (const cap of Object.keys(row)) {
      if (!(cap in input.capabilities)) {
        throw new Error(
          `permission-preview: matrix row "${role}" references unknown capability "${cap}".`,
        );
      }
      assertCell(row[cap as C] as MatrixCell, `${role}.${cap}`);
    }
  }
  for (const [id, cap] of Object.entries(input.capabilities) as [string, CapabilityDefinition][]) {
    if (cap.default !== undefined) assertCell(cap.default, `${id}.default`);
  }
  for (const [key, ep] of Object.entries(input.endpoints ?? {})) {
    parseEndpointKey(key);
    for (const role of [...Object.keys(ep.forbidden ?? {}), ...(ep.allow ?? [])]) {
      if (!(role in input.roles)) {
        throw new Error(`permission-preview: endpoint "${key}" references unknown role "${role}".`);
      }
    }
  }
  const defaultRole = input.defaultRole ?? roleIds[0]!;
  if (!(defaultRole in input.roles)) {
    throw new Error(`permission-preview: defaultRole "${defaultRole}" is not a defined role.`);
  }

  return {
    roles: input.roles,
    capabilities: input.capabilities,
    matrix: input.matrix,
    endpoints: input.endpoints ?? {},
    defaultRole,
    forbiddenResponse: { ...DEFAULT_FORBIDDEN, ...input.forbiddenResponse },
    unauthorizedResponse: { ...DEFAULT_UNAUTHORIZED, ...input.unauthorizedResponse },
    roleIds,
    capabilityIds,
  };
}

function assertCell(cell: MatrixCell, where: string): void {
  const state = typeof cell === 'string' ? cell : cell?.state;
  if (!STATES.includes(state as CapabilityState)) {
    throw new Error(
      `permission-preview: invalid state "${String(state)}" at ${where}. Use enabled, disabled or hidden.`,
    );
  }
}

/** Look up how `capability` should render for `role`. */
export function getPermission<R extends string, C extends string>(
  config: PermissionConfig<R, C>,
  role: R,
  capability: C,
): Permission {
  if (!(capability in config.capabilities)) {
    throw new Error(`permission-preview: unknown capability "${capability}".`);
  }
  const cell: MatrixCell =
    config.matrix[role]?.[capability] ?? config.capabilities[capability].default ?? 'hidden';
  const state = typeof cell === 'string' ? cell : cell.state;
  const reason = typeof cell === 'string' ? undefined : cell.reason;
  return { state, allowed: state === 'enabled', ...(reason ? { reason } : {}) };
}

/** Full matrix as rows of `{ role, capability, ...permission }`, handy for tables and snapshots. */
export function describeMatrix<R extends string, C extends string>(
  config: PermissionConfig<R, C>,
): Array<{ role: R; capability: C } & Permission> {
  return config.roleIds.flatMap((role) =>
    config.capabilityIds.map((capability) => ({
      role,
      capability,
      ...getPermission(config, role, capability),
    })),
  );
}

/** Parse `"PATCH /api/docs/:id"` into its method and path pattern. */
export function parseEndpointKey(key: string): { method: string; path: string } {
  const match = /^\s*([A-Za-z]+)\s+(\S+)\s*$/.exec(key);
  if (!match) {
    throw new Error(
      `permission-preview: endpoint key "${key}" must look like "METHOD /path/:param".`,
    );
  }
  return { method: match[1]!.toUpperCase(), path: match[2]! };
}

/** Match a concrete pathname against a `/docs/:id` style pattern. */
export function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const strip = (s: string) => s.replace(/\/+$/, '') || '/';
  const a = strip(pattern).split('/');
  const b = strip(pathname).split('/');
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const seg = a[i]!;
    if (seg.startsWith(':')) params[seg.slice(1)] = decodeURIComponent(b[i]!);
    else if (seg !== '*' && seg !== b[i]) return null;
  }
  return params;
}

/**
 * Decide what the fixture API answers for a request. Order of precedence:
 * scenario `loading` → scenario `unauthorized` → per-role forbidden/allow →
 * success fixture. This is what the MSW adapter calls for every request.
 */
export function resolveEndpoint<R extends string, C extends string>(
  config: PermissionConfig<R, C>,
  request: { role: R; method: string; pathname: string; scenario?: Scenario },
): EndpointOutcome {
  const method = request.method.toUpperCase();
  for (const [key, ep] of Object.entries(config.endpoints)) {
    const parsed = parseEndpointKey(key);
    if (parsed.method !== method) continue;
    const params = matchPath(parsed.path, request.pathname);
    if (!params) continue;

    const scenario = request.scenario ?? 'normal';
    if (scenario === 'loading') return { kind: 'loading' };
    if (scenario === 'unauthorized') {
      return toOutcome('unauthorized', config.unauthorizedResponse, 401);
    }
    const custom = ep.forbidden?.[request.role];
    if (custom) {
      const res: FixtureResponse =
        custom === true ? config.forbiddenResponse : { ...config.forbiddenResponse, ...(custom as FixtureResponse) };
      return toOutcome('forbidden', res, 403);
    }
    if (ep.allow && !ep.allow.includes(request.role)) {
      return toOutcome('forbidden', config.forbiddenResponse, 403);
    }
    const res =
      typeof ep.response === 'function'
        ? ep.response({ role: request.role, params, method, path: request.pathname })
        : ep.response;
    return toOutcome('ok', res, 200);
  }
  return { kind: 'unmatched' };
}

function toOutcome<K extends 'ok' | 'forbidden' | 'unauthorized'>(
  kind: K,
  res: FixtureResponse,
  fallbackStatus: number,
) {
  return {
    kind,
    status: res.status ?? fallbackStatus,
    body: res.body ?? null,
    headers: res.headers ?? {},
    delay: res.delay ?? 0,
  };
}

declare const process: { env: { NODE_ENV?: string } } | undefined;

/**
 * `true` unless the bundler reports a production build. Bundlers (Vite,
 * webpack, Next.js, esbuild) statically replace `process.env.NODE_ENV`, so in
 * production this folds to `false` and dev-only UI can be tree-shaken.
 */
export function isDevelopment(): boolean {
  try {
    return process!.env.NODE_ENV !== 'production';
  } catch {
    return true;
  }
}

export interface PreviewState<R extends string = string> {
  role: R;
  scenario: Scenario;
}

export interface PreviewStore<R extends string = string> {
  getState(): PreviewState<R>;
  setRole(role: R): void;
  setScenario(scenario: Scenario): void;
  subscribe(listener: (state: PreviewState<R>) => void): () => void;
}

export interface PreviewStoreOptions<R extends string> {
  /** localStorage key used to remember the role between reloads. `false` disables persistence. */
  storageKey?: string | false;
  /** Read `?role=` and `?scenario=` from the URL on start. Defaults to `true`. */
  readUrl?: boolean;
  initialRole?: R;
  initialScenario?: Scenario;
}

const SCENARIOS: readonly Scenario[] = ['normal', 'loading', 'unauthorized'];

/**
 * The single source of truth for the active role and scenario. Share one
 * store between the React provider and the MSW handlers so that switching a
 * role changes both the controls and the API answers at the same time.
 */
export function createPreviewStore<R extends string, C extends string>(
  config: PermissionConfig<R, C>,
  options: PreviewStoreOptions<R> = {},
): PreviewStore<R> {
  const storageKey = options.storageKey === undefined ? 'permission-preview' : options.storageKey;
  const isRole = (v: unknown): v is R => typeof v === 'string' && v in config.roles;
  const isScenario = (v: unknown): v is Scenario => SCENARIOS.includes(v as Scenario);

  let stored: Partial<PreviewState> = {};
  if (storageKey) {
    try {
      stored = JSON.parse(globalThis.localStorage?.getItem(storageKey) ?? '{}') ?? {};
    } catch {
      stored = {};
    }
  }
  let fromUrl: Partial<PreviewState> = {};
  if (options.readUrl !== false) {
    try {
      const q = new URLSearchParams(globalThis.location?.search ?? '');
      fromUrl = { role: q.get('role') ?? undefined, scenario: (q.get('scenario') as Scenario) ?? undefined };
    } catch {
      fromUrl = {};
    }
  }

  const pickRole = [fromUrl.role, options.initialRole, stored.role].find(isRole) ?? config.defaultRole;
  const pickScenario =
    [fromUrl.scenario, options.initialScenario, stored.scenario].find(isScenario) ?? 'normal';
  let state: PreviewState<R> = { role: pickRole, scenario: pickScenario };
  const listeners = new Set<(s: PreviewState<R>) => void>();

  const commit = (next: PreviewState<R>) => {
    state = next;
    if (storageKey) {
      try {
        globalThis.localStorage?.setItem(storageKey, JSON.stringify(state));
      } catch {
        /* storage may be unavailable (private mode, SSR) */
      }
    }
    listeners.forEach((l) => l(state));
  };

  return {
    getState: () => state,
    setRole(role) {
      if (!isRole(role)) throw new Error(`permission-preview: unknown role "${String(role)}".`);
      if (role !== state.role) commit({ ...state, role });
    },
    setScenario(scenario) {
      if (!isScenario(scenario)) {
        throw new Error(`permission-preview: unknown scenario "${String(scenario)}".`);
      }
      if (scenario !== state.scenario) commit({ ...state, scenario });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
