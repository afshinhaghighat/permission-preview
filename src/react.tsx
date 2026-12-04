import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  createPreviewStore,
  getPermission,
  isDevelopment,
  type Permission,
  type PermissionConfig,
  type PreviewStore,
  type Scenario,
} from './core';

interface ContextValue {
  config: PermissionConfig<string, string>;
  store: PreviewStore<string>;
}

const PreviewContext = createContext<ContextValue | null>(null);

export interface PermissionPreviewProviderProps<R extends string, C extends string> {
  config: PermissionConfig<R, C>;
  /** Share this store with `createHandlers` so the API follows the same role. */
  store?: PreviewStore<R>;
  children?: ReactNode;
}

/** Provides the active role and scenario to every hook and component below it. */
export function PermissionPreviewProvider<R extends string, C extends string>({
  config,
  store,
  children,
}: PermissionPreviewProviderProps<R, C>) {
  const value = useMemo<ContextValue>(
    () => ({
      config: config as unknown as PermissionConfig<string, string>,
      store: (store ?? createPreviewStore(config)) as unknown as PreviewStore<string>,
    }),
    [config, store],
  );
  return <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>;
}

function useCtx(): ContextValue {
  const ctx = useContext(PreviewContext);
  if (!ctx) {
    throw new Error('permission-preview: wrap your tree in <PermissionPreviewProvider>.');
  }
  return ctx;
}

function usePreviewState() {
  const { store } = useCtx();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

/** Current role id plus a setter. */
export function useRole<R extends string = string>(): [R, (role: R) => void] {
  const { store } = useCtx();
  const { role } = usePreviewState();
  const set = useCallback((r: R) => store.setRole(r), [store]);
  return [role as R, set];
}

/** Current simulation scenario plus a setter. */
export function useScenario(): [Scenario, (scenario: Scenario) => void] {
  const { store } = useCtx();
  const { scenario } = usePreviewState();
  const set = useCallback((s: Scenario) => store.setScenario(s), [store]);
  return [scenario, set];
}

/** How `capability` should render for the active role. */
export function usePermission<C extends string = string>(capability: C): Permission {
  const { config } = useCtx();
  const { role } = usePreviewState();
  return getPermission(config, role, capability);
}

export interface CanProps<C extends string = string> {
  capability: C;
  /**
   * Render function receiving the permission. Hidden capabilities never call
   * it. Use this to wire `disabled` and the visible reason yourself.
   */
  children: ReactNode | ((permission: Permission) => ReactNode);
  /** Rendered instead when the capability is hidden. */
  fallback?: ReactNode;
}

/** Renders children unless the capability is hidden for the active role. */
export function Can<C extends string = string>({ capability, children, fallback = null }: CanProps<C>) {
  const permission = usePermission(capability);
  if (permission.state === 'hidden') return <>{fallback}</>;
  return <>{typeof children === 'function' ? children(permission) : children}</>;
}

export interface RoleSwitcherProps {
  /**
   * Force the switcher on or off. By default it renders only in development
   * builds (`process.env.NODE_ENV !== 'production'`).
   */
  enabled?: boolean;
  /** Show the loading / unauthorized scenario picker. Defaults to `true`. */
  showScenario?: boolean;
  /** Fixed corner overlay (default) or inline in the layout. */
  placement?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'inline';
  className?: string;
  style?: CSSProperties;
}

const SCENARIO_LABELS: Record<Scenario, string> = {
  normal: 'Normal API',
  loading: 'Loading (requests hang)',
  unauthorized: 'Unauthorized (401)',
};

/**
 * Development-only floating panel to switch the previewed role and API
 * scenario. Renders nothing in production unless `enabled` is passed.
 */
export function RoleSwitcher({
  enabled,
  showScenario = true,
  placement = 'bottom-right',
  className,
  style,
}: RoleSwitcherProps) {
  const { config } = useCtx();
  const [role, setRole] = useRole();
  const [scenario, setScenario] = useScenario();
  if (!(enabled ?? isDevelopment())) return null;

  const [v, h] = placement === 'inline' ? [] : placement.split('-');
  const position: CSSProperties =
    placement === 'inline'
      ? {}
      : { position: 'fixed', [v as string]: 16, [h as string]: 16, zIndex: 2147483000 };

  return (
    <section
      aria-label="Permission preview"
      data-permission-preview=""
      className={className}
      style={{
        ...position,
        font: '13px/1.4 system-ui, sans-serif',
        fontFamily: 'inherit',
        background: '#111827',
        color: '#f9fafb',
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: '0 8px 24px rgba(0,0,0,.25)',
        display: 'grid',
        gap: 6,
        minWidth: 200,
        ...style,
      }}
    >
      <strong style={{ fontSize: 11, letterSpacing: '.06em', textTransform: 'uppercase', opacity: 0.7 }}>
        Preview as
      </strong>
      <label style={{ display: 'grid', gap: 2 }}>
        <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          Role
        </span>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          style={{ font: 'inherit', padding: '4px 6px', borderRadius: 6 }}
        >
          {config.roleIds.map((id) => (
            <option key={id} value={id}>
              {config.roles[id]!.label}
            </option>
          ))}
        </select>
      </label>
      {config.roles[role]?.description && (
        <span style={{ opacity: 0.75 }}>{config.roles[role]!.description}</span>
      )}
      {showScenario && (
        <label style={{ display: 'grid', gap: 2 }}>
          <span style={{ opacity: 0.7 }}>API scenario</span>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value as Scenario)}
            style={{ font: 'inherit', padding: '4px 6px', borderRadius: 6 }}
          >
            {(Object.keys(SCENARIO_LABELS) as Scenario[]).map((s) => (
              <option key={s} value={s}>
                {SCENARIO_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
}

export type { Permission, Scenario } from './core';
