import { useMemo, useState, type ReactNode } from 'react';
import {
  Can,
  PermissionPreviewProvider,
  RoleSwitcher,
  usePermission,
  useRole,
  useScenario,
} from 'permission-preview/react';
import { createPreviewStore, describeMatrix, type Scenario } from 'permission-preview';
import { DOC, permissions, type Capability, type Role } from './permissions';
import { ROLE_THEME } from './roleTheme';
import { callApi, useApi, type ApiResult } from './useApi';
import { CodeTabs, InstallPill } from './Code';
import { SNIPPETS } from './snippets';

type Doc = typeof DOC;
type Action = { capability: Capability; method: string; path: string; tone?: 'danger' | 'quiet'; icon: ReactNode };
type LogEntry = {
  id: number;
  role: Role;
  scenario: Scenario;
  label: string;
  method: string;
  url: string;
  ms: number;
  result: ApiResult<unknown>;
};

const REPO = 'https://github.com/afshinhaghighat/permission-preview';

const I = {
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />,
  comment: <path d="M4 5h16v11H9l-5 4V5z" />,
  publish: <path d="M12 3v12M7 8l5-5 5 5M5 21h14" />,
  audit: <path d="M5 4h11l3 3v13H5zM9 10h6M9 14h6M9 18h3" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  eye: <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z" />,
  lock: <path d="M6 11h12v9H6zM9 11V8a3 3 0 016 0v3" />,
  plug: <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0V8zM12 17v4" />,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  link: <path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1" />,
  shield: <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
};
const Icon = ({ d, size = 18 }: { d: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const ACTIONS: Action[] = [
  { capability: 'doc.edit', method: 'PATCH', path: `/api/documents/${DOC.id}`, icon: I.edit },
  { capability: 'doc.comment', method: 'POST', path: `/api/documents/${DOC.id}/comments`, icon: I.comment, tone: 'quiet' },
  { capability: 'doc.publish', method: 'POST', path: `/api/documents/${DOC.id}/publish`, icon: I.publish },
  { capability: 'audit.view', method: 'GET', path: `/api/documents/${DOC.id}/audit`, icon: I.audit, tone: 'quiet' },
  { capability: 'doc.delete', method: 'DELETE', path: `/api/documents/${DOC.id}`, icon: I.trash, tone: 'danger' },
];

/* ───────────────────────────── page ───────────────────────────── */

export function App() {
  return (
    <>
      <Nav />
      <Hero />
      <section id="playground" className="section">
        <SectionHead
          kicker="01 · Playground"
          title="One page, every role"
          text="Pick who you are on the left. The mock product re-renders with that role's controls, and every click hits a mocked API that answers as that role would. Watch the inspector on the right."
        />
        <DocumentPage />
      </section>
      <section id="glance" className="section tint">
        <SectionHead
          kicker="02 · At a glance"
          title="All four roles, side by side"
          text="Each card renders the same toolbar through its own provider, so you can compare hidden, disabled and enabled actions at once. Click a card to open it in the playground."
        />
        <RolesAtAGlance />
      </section>
      <section id="matrix" className="section">
        <SectionHead
          kicker="03 · Role matrix"
          title="The single source of truth"
          text="Every cell comes from one typed fixture file. Missing cells fail closed as hidden, and disabled cells carry the reason your users will read."
        />
        <MatrixTable />
      </section>
      <section id="features" className="section tint">
        <SectionHead kicker="04 · What's inside" title="Small library, complete preview workflow" />
        <Features />
      </section>
      <section id="code" className="section">
        <SectionHead
          kicker="05 · Get started"
          title="Four files and you're previewing"
          text="This is the whole integration. The demo above runs exactly this setup."
        />
        <div className="code-wrap">
          <CodeTabs files={SNIPPETS} />
          <ol className="steps">
            <li><strong>Describe</strong> roles, the matrix and API fixtures in one typed file.</li>
            <li><strong>Share</strong> one store between React and MSW.</li>
            <li><strong>Mount</strong> the provider and the dev-only switcher.</li>
            <li><strong>Gate</strong> controls with <code>&lt;Can&gt;</code> or <code>usePermission</code>.</li>
            <li className="cta-row">
              <InstallPill />
            </li>
          </ol>
        </div>
      </section>
      <Footer />
      <RoleSwitcher enabled placement="bottom-right" className="dev-switcher" />
    </>
  );
}

function Nav() {
  return (
    <header className="nav">
      <a className="brand" href="#top">
        <Logo /> permission-preview
      </a>
      <nav>
        <a href="#playground">Playground</a>
        <a href="#matrix">Matrix</a>
        <a href={`${REPO}/blob/main/docs/reference.md`}>Docs</a>
        <a href="./storybook/">Storybook</a>
        <a className="gh" href={REPO}>GitHub</a>
      </nav>
    </header>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
      <rect x="2" y="2" width="28" height="28" rx="9" fill="var(--ink)" />
      <circle cx="12" cy="13" r="4" fill="#fbbf24" />
      <circle cx="20" cy="13" r="4" fill="#5eead4" opacity=".9" />
      <path d="M8 23c2-3 6-3 8 0M16 23c2-3 6-3 8 0" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Hero() {
  const [role, setRole] = useRole<Role>();
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <p className="kicker">React · TypeScript · MSW · Storybook</p>
        <h1>
          See your app through <em>every</em> role's eyes.
        </h1>
        <p className="lede">
          A typed role matrix, a dev-only role switcher and mocked API answers, so you can review what admins, editors,
          support staff and guests really get, including the 403s and 401s nobody remembers to design.
        </p>
        <div className="hero-cta">
          <a className="btn primary" href="#playground">Open the playground</a>
          <InstallPill />
        </div>
        <ul className="badges">
          <li>Zero runtime deps</li>
          <li>ESM + CJS + types</li>
          <li>Dev-only by default</li>
        </ul>
      </div>
      <div className="hero-art" aria-label="Choose a role to preview">
        {permissions.roleIds.map((r, i) => (
          <button
            key={r}
            className={`persona ${r === role ? 'on' : ''}`}
            style={{ ['--c' as string]: ROLE_THEME[r].color, ['--s' as string]: ROLE_THEME[r].soft, ['--i' as string]: i }}
            onClick={() => {
              setRole(r);
              document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <Avatar role={r} />
            <span>
              <strong>{permissions.roles[r].label}</strong>
              <small>{ROLE_THEME[r].person}</small>
            </span>
            <MiniStates role={r} />
          </button>
        ))}
      </div>
    </section>
  );
}

function MiniStates({ role }: { role: Role }) {
  const rows = describeMatrix(permissions).filter((x) => x.role === role);
  return (
    <span className="mini" aria-hidden>
      {rows.map((x) => (
        <i key={x.capability} className={x.state} />
      ))}
    </span>
  );
}

function SectionHead({ kicker, title, text }: { kicker: string; title: string; text?: string }) {
  return (
    <div className="section-head">
      <p className="kicker">{kicker}</p>
      <h2>{title}</h2>
      {text && <p className="lede">{text}</p>}
    </div>
  );
}

function Avatar({ role, size = 40 }: { role: Role; size?: number }) {
  const t = ROLE_THEME[role];
  return (
    <span className="avatar" style={{ background: t.soft, color: t.color, width: size, height: size }} aria-hidden>
      {t.initials}
    </span>
  );
}

/* ─────────────────────────── playground ─────────────────────────── */

const SCENARIOS: Array<{ id: Scenario; label: string; hint: string }> = [
  { id: 'normal', label: 'Normal', hint: 'Role-based fixtures' },
  { id: 'loading', label: 'Loading', hint: 'Requests never resolve' },
  { id: 'unauthorized', label: '401', hint: 'Session expired, any role' },
];

function ControlRail() {
  const [role, setRole] = useRole<Role>();
  const [scenario, setScenario] = useScenario();
  return (
    <div className="rail">
      <p className="rail-label" id="rail-role">Preview as</p>
      <div role="radiogroup" aria-labelledby="rail-role" className="role-list">
        {permissions.roleIds.map((r) => (
          <button
            key={r}
            role="radio"
            aria-checked={r === role}
            className="role-card"
            style={{ ['--c' as string]: ROLE_THEME[r].color, ['--s' as string]: ROLE_THEME[r].soft }}
            onClick={() => setRole(r)}
          >
            <Avatar role={r} size={34} />
            <span>
              <strong>{permissions.roles[r].label}</strong>
              <small>{permissions.roles[r].description}</small>
            </span>
          </button>
        ))}
      </div>
      <p className="rail-label" id="rail-scn">API scenario</p>
      <div role="radiogroup" aria-labelledby="rail-scn" className="segmented">
        {SCENARIOS.map((s) => (
          <button key={s.id} role="radio" aria-checked={s.id === scenario} title={s.hint} onClick={() => setScenario(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <p className="rail-hint">{SCENARIOS.find((s) => s.id === scenario)!.hint}. Scenarios apply to every role.</p>
      <a className="rail-link" href={`?role=${role}&scenario=${scenario}`}>
        <Icon d={I.link} size={14} /> Shareable link for this view
      </a>
    </div>
  );
}

export function DocumentPage() {
  const [role] = useRole<Role>();
  const [scenario] = useScenario();
  const [log, setLog] = useState<LogEntry[]>([]);

  const run = async (a: Action) => {
    const t0 = performance.now();
    const result = await callApi(a.method, a.path);
    const entry: LogEntry = {
      id: Date.now() + Math.random(),
      role,
      scenario,
      label: permissions.capabilities[a.capability].label,
      method: a.method,
      url: a.path,
      ms: Math.round(performance.now() - t0),
      result,
    };
    setLog((l) => [entry, ...l.slice(0, 9)]);
  };

  return (
    <div className="playground">
      <ControlRail />
      <div className="browser" style={{ ['--c' as string]: ROLE_THEME[role].color }}>
        <div className="browser-bar">
          <span className="dots"><i /><i /><i /></span>
          <span className="url">acme.docs/{DOC.id}<em>?role={role}</em></span>
        </div>
        <div className="app">
          <aside className="app-side" aria-hidden>
            <span className="app-logo">acme<b>docs</b></span>
            <span className="app-nav on">Roadmaps</span>
            <span className="app-nav">Specs</span>
            <span className="app-nav">Meeting notes</span>
            <span className="app-me">
              <Avatar role={role} size={26} />
              {permissions.roles[role].label}
            </span>
          </aside>
          <DocumentView onRun={run} />
        </div>
      </div>
      <Inspector log={log} onClear={() => setLog([])} />
    </div>
  );
}

function DocumentView({ onRun }: { onRun: (a: Action) => void }) {
  const [role] = useRole<Role>();
  const [scenario] = useScenario();
  const doc = useApi<Doc>(`/api/documents/${DOC.id}`, `${role}:${scenario}`);

  if (doc.status === 'loading' || doc.status === 'idle') {
    return (
      <main className="app-main" aria-busy="true">
        <div className="skeleton w40" />
        <div className="skeleton w70 tall" />
        <div className="skeleton w90" />
        <div className="skeleton w80" />
        <p role="status" className="loading-line"><span className="spinner" aria-hidden /> Loading document…</p>
        {scenario === 'loading' && <p className="muted small">The “Loading” scenario keeps every mocked request pending.</p>}
      </main>
    );
  }
  if (doc.status === 'unauthorized') {
    return (
      <main className="app-main center" data-testid="unauthorized-screen">
        <span className="state-icon warn"><Icon d={I.lock} size={28} /></span>
        <h3>You've been signed out</h3>
        <p className="muted">{doc.message}</p>
        <button className="btn primary">Sign in again</button>
        <p className="muted small">HTTP {doc.code} from the mock API · driven by the scenario, not the role</p>
      </main>
    );
  }
  if (doc.status !== 'ok') {
    return (
      <main className="app-main center">
        <h3>Could not load the document</h3>
        <p className="muted">{doc.message}</p>
      </main>
    );
  }
  return (
    <main className="app-main">
      <p className="doc-meta">
        <span className="status-dot" /> {doc.data.status} · updated {new Date(doc.data.updatedAt).toLocaleDateString()}
      </p>
      <h3 className="doc-title">{doc.data.title}</h3>
      <p className="doc-body">{doc.data.body}</p>
      <div className="toolbar" role="toolbar" aria-label="Document actions">
        {ACTIONS.map((a) => (
          <ActionButton key={a.capability} action={a} onRun={onRun} />
        ))}
      </div>
      <HiddenSummary />
    </main>
  );
}

function ActionButton({ action, onRun }: { action: Action; onRun: (a: Action) => void }) {
  const label = permissions.capabilities[action.capability].label;
  const reasonId = `reason-${action.capability.replace('.', '-')}`;
  return (
    <Can capability={action.capability}>
      {({ allowed, reason }) => (
        <span className="action">
          <button
            className={`btn ${action.tone ?? 'solid'}`}
            disabled={!allowed}
            aria-describedby={reason ? reasonId : undefined}
            onClick={() => onRun(action)}
          >
            <Icon d={action.icon} size={16} />
            {label}
          </button>
          {reason && (
            <small id={reasonId} className="reason">
              <Icon d={I.lock} size={12} /> {reason}
            </small>
          )}
        </span>
      )}
    </Can>
  );
}

function HiddenSummary() {
  const hidden = ACTIONS.filter((a) => usePermission(a.capability).state === 'hidden');
  if (hidden.length === 0) return <p className="hidden-note all">Nothing hidden: this role sees every action.</p>;
  return (
    <p className="hidden-note" data-testid="hidden-summary">
      <Icon d={I.eye} size={14} /> Hidden for this role:{' '}
      {hidden.map((a) => (
        <span key={a.capability} className="ghost-chip">{permissions.capabilities[a.capability].label}</span>
      ))}
    </p>
  );
}

function Inspector({ log, onClear }: { log: LogEntry[]; onClear: () => void }) {
  return (
    <aside className="inspector" aria-label="API outcomes">
      <div className="inspector-head">
        <h3>API outcomes</h3>
        {log.length > 0 && <button className="ghost small" onClick={onClear}>Clear</button>}
      </div>
      {log.length === 0 ? (
        <div className="empty">
          <Icon d={I.plug} size={22} />
          <p>Click an action in the app. Each request is answered by MSW using the selected role's fixture.</p>
        </div>
      ) : (
        <ol>
          {log.map((e) => (
            <li key={e.id} data-testid="api-outcome" data-status={e.result.status}>
              <details>
                <summary>
                  <span className={`pill ${e.result.status}`}>
                    {'code' in e.result ? e.result.code : ''} {e.result.status}
                  </span>
                  <span className="sum">
                    <strong>{e.label}</strong>
                    <span className="by" style={{ color: ROLE_THEME[e.role].color }}>as {permissions.roles[e.role].label}</span>
                  </span>
                  <span className="ms">{e.ms}ms</span>
                </summary>
                <code className="req">{e.method} {e.url}</code>
                <pre>{JSON.stringify('data' in e.result ? e.result.data : { message: 'message' in e.result ? e.result.message : null }, null, 2)}</pre>
              </details>
              {'message' in e.result && <em className="msg">{e.result.message}</em>}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

/* ─────────────────────────── at a glance ─────────────────────────── */

function RolesAtAGlance() {
  const [, setMainRole] = useRole<Role>();
  // One isolated store per role: no persistence, no URL, UI only.
  const stores = useMemo(
    () =>
      Object.fromEntries(
        permissions.roleIds.map((r) => [r, createPreviewStore(permissions, { storageKey: false, readUrl: false, initialRole: r })]),
      ) as Record<Role, ReturnType<typeof createPreviewStore<Role, Capability>>>,
    [],
  );
  return (
    <div className="glance">
      {permissions.roleIds.map((r) => (
        <button
          key={r}
          className="glance-card"
          style={{ ['--c' as string]: ROLE_THEME[r].color, ['--s' as string]: ROLE_THEME[r].soft }}
          onClick={() => {
            setMainRole(r);
            document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          <span className="glance-head">
            <Avatar role={r} size={36} />
            <span>
              <strong>{permissions.roles[r].label}</strong>
              <small>{ROLE_THEME[r].person}</small>
            </span>
          </span>
          <PermissionPreviewProvider config={permissions} store={stores[r]}>
            <GlanceList />
          </PermissionPreviewProvider>
          <span className="glance-open">Open in playground →</span>
        </button>
      ))}
    </div>
  );
}

function GlanceList() {
  return (
    <span className="glance-list">
      {ACTIONS.map((a) => (
        <GlanceRow key={a.capability} action={a} />
      ))}
    </span>
  );
}

function GlanceRow({ action }: { action: Action }) {
  const p = usePermission(action.capability);
  return (
    <span className={`glance-row ${p.state}`}>
      <Icon d={action.icon} size={15} />
      <span className="name">{permissions.capabilities[action.capability].label}</span>
      <span className="state">{p.state}</span>
      {p.reason && <small>{p.reason}</small>}
    </span>
  );
}

/* ─────────────────────────── matrix ─────────────────────────── */

export function MatrixTable() {
  const [role, setRole] = useRole<Role>();
  const rows = describeMatrix(permissions);
  return (
    <div className="matrix-card">
      <div className="legend">
        <span><i className="enabled" /> enabled</span>
        <span><i className="disabled" /> disabled + reason</span>
        <span><i className="hidden" /> hidden</span>
        <span className="muted">Click a column to preview that role</span>
      </div>
      <div className="table-scroll">
        <table className="matrix">
          <thead>
            <tr>
              <th>Capability</th>
              {permissions.roleIds.map((r) => (
                <th key={r} className={r === role ? 'current' : ''} style={{ ['--c' as string]: ROLE_THEME[r].color }}>
                  <button className="col-btn" onClick={() => setRole(r)}>
                    <Avatar role={r} size={24} />
                    {permissions.roles[r].label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.capabilityIds.map((c) => (
              <tr key={c}>
                <th>
                  {permissions.capabilities[c].label}
                  <code>{c}</code>
                </th>
                {permissions.roleIds.map((r) => {
                  const cell = rows.find((x) => x.role === r && x.capability === c)!;
                  return (
                    <td key={r} className={r === role ? 'current' : ''} style={{ ['--c' as string]: ROLE_THEME[r].color }}>
                      <span className={`state-pill ${cell.state}`}>{cell.state}</span>
                      {cell.reason && <small>{cell.reason}</small>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ─────────────────────────── features ─────────────────────────── */

const FEATURES = [
  { icon: I.grid, title: 'Typed role matrix', text: 'Enabled, disabled with a reason, or hidden. Typos fail at compile time and at load; missing cells fail closed.' },
  { icon: I.plug, title: 'API fixtures, independent', text: 'Per-endpoint allow lists and custom 403 bodies, separate from the UI, so you can preview "UI says yes, server says no".' },
  { icon: I.bolt, title: 'Loading & 401 scenarios', text: 'Flip every mocked request to pending or unauthorized for any role, and design the screens nobody sees.' },
  { icon: I.eye, title: 'Dev-only switcher', text: 'A floating “Preview as” panel that compiles away in production builds unless you opt in.' },
  { icon: I.link, title: 'Shareable state', text: 'Role and scenario persist locally and load from ?role=&scenario=, perfect for links in pull requests.' },
  { icon: I.shield, title: 'Honest about security', text: 'A preview, not authorization. The docs spell out the server boundary so nobody mistakes a hidden button for access control.' },
];

function Features() {
  return (
    <div className="features">
      {FEATURES.map((f) => (
        <article key={f.title} className="feature">
          <span className="feature-icon"><Icon d={f.icon} size={22} /></span>
          <h3>{f.title}</h3>
          <p>{f.text}</p>
        </article>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <span className="brand"><Logo /> permission-preview</span>
      <span>
        MIT © <a href="https://afshin.dev">Afshin Haghighatnia</a> · <a href={REPO}>GitHub</a> · <a href={`${REPO}/blob/main/docs/reference.md`}>Docs</a> ·{' '}
        <a href="https://www.npmjs.com/package/permission-preview">npm</a>
      </span>
    </footer>
  );
}
