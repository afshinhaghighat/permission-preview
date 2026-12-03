#!/usr/bin/env bash
# Install smoke test: pack the library, install the tarball into a brand-new
# consumer project and check that ESM, CommonJS and TypeScript types all work.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cd "$ROOT"
npm run build >/dev/null
TARBALL="$(npm pack --silent --pack-destination "$WORK" | tail -1)"
echo "packed $TARBALL"

cd "$WORK"
npm init -y >/dev/null
npm pkg set type=module >/dev/null
npm install --silent --no-audit --no-fund "./$TARBALL" react react-dom msw typescript @types/react >/dev/null

cat > consumer.ts <<'TS'
import { definePermissions, getPermission, resolveEndpoint, createPreviewStore } from 'permission-preview';
import { PermissionPreviewProvider, RoleSwitcher, usePermission, Can } from 'permission-preview/react';
import { createHandlers } from 'permission-preview/msw';

const config = definePermissions({
  roles: { editor: { label: 'Editor' }, guest: { label: 'Guest' } },
  capabilities: { 'doc.edit': { label: 'Edit' } },
  matrix: { editor: { 'doc.edit': 'enabled' }, guest: { 'doc.edit': { state: 'disabled', reason: 'Sign in' } } },
  endpoints: { 'PATCH /api/doc': { response: { body: { ok: true } }, forbidden: { guest: true } } },
});

const store = createPreviewStore(config, { storageKey: false });
const handlers = createHandlers(config, { store });
// @ts-expect-error unknown role must not type-check
getPermission(config, 'nobody', 'doc.edit');

console.log(JSON.stringify({
  guest: getPermission(config, 'guest', 'doc.edit'),
  api: resolveEndpoint(config, { role: 'guest', method: 'PATCH', pathname: '/api/doc' }).kind,
  handlers: handlers.length,
  react: [typeof PermissionPreviewProvider, typeof RoleSwitcher, typeof usePermission, typeof Can].join(','),
}));
TS

cat > tsconfig.json <<'TS'
{ "compilerOptions": { "strict": true, "module": "NodeNext", "moduleResolution": "NodeNext", "target": "ES2022", "jsx": "react-jsx", "skipLibCheck": false, "lib": ["ES2022", "DOM"], "outDir": "out" } }
TS
npx tsc -p . && node out/consumer.js

cat > consumer.cjs <<'JS'
const { getPermission, definePermissions } = require('permission-preview');
require('permission-preview/react');
require('permission-preview/msw');
const c = definePermissions({ roles: { a: { label: 'A' } }, capabilities: { x: { label: 'X' } }, matrix: { a: { x: 'enabled' } } });
console.log('cjs', getPermission(c, 'a', 'x').state);
JS
node consumer.cjs
echo "smoke test passed"
