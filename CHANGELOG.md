# Changelog

All notable changes to this project are recorded here, one entry per release. Versions follow [Semantic Versioning](https://semver.org): fixes are patch releases and new features are minor releases. While the version is 0.x, breaking changes bump the minor version and are marked **Breaking:**. How releases are made is described in [RELEASING.md](RELEASING.md).

## [0.1.1](https://github.com/afshinhaghighat/permission-preview/releases/tag/v0.1.1) - 2026-12-11

### Fixes and improvements

- Demo: cool blue palette for the page, inspector, code panel, role colours, logo and favicon, with retaken screenshots ([#5](https://github.com/afshinhaghighat/permission-preview/pull/5)) ([#8](https://github.com/afshinhaghighat/permission-preview/pull/8))

- Demo: display headings use Montserrat instead of Playfair Display, with retaken screenshots ([#6](https://github.com/afshinhaghighat/permission-preview/pull/6)) ([#7](https://github.com/afshinhaghighat/permission-preview/pull/7))

## [0.1.0](https://github.com/afshinhaghighat/permission-preview/releases/tag/v0.1.0) - 2026-12-03

### Added

- `definePermissions()` with a typed role × capability matrix (`enabled`, `disabled` with a visible reason, `hidden`), validated at load time and failing closed for missing cells.
- Fixture `endpoints` configured independently from the UI matrix: `allow` lists, per-role `forbidden` responses and response functions with route params.
- `loading` and `unauthorized` API scenarios that apply to every role.
- `createPreviewStore()` shared by React and MSW, persisted to `localStorage` and seeded from `?role=` / `?scenario=`.
- React bindings: `PermissionPreviewProvider`, `usePermission`, `useRole`, `useScenario`, `<Can>` and a development-only `<RoleSwitcher>`.
- MSW adapter `createHandlers()` (`permission-preview/msw`).
- Runnable example app (live demo on GitHub Pages), Storybook stories, Playwright acceptance tests and an install smoke test.
- Redesigned the live demo as a full showcase: playground with role cards, scenario switch, mock product frame and API inspector; all roles side by side; interactive role matrix; feature overview and copyable setup code. Responsive and dark-mode aware.
