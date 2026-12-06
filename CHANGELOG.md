# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Redesigned the live demo as a full showcase: playground with role cards, scenario switch, mock product frame and API inspector; all roles side by side; interactive role matrix; feature overview and copyable setup code. Responsive and dark-mode aware.
- Demo: icons now come from Lucide.

## [0.1.0] - 2026-12-03

### Added

- `definePermissions()` with a typed role × capability matrix (`enabled`, `disabled` with a visible reason, `hidden`), validated at load time and failing closed for missing cells.
- Fixture `endpoints` configured independently from the UI matrix: `allow` lists, per-role `forbidden` responses and response functions with route params.
- `loading` and `unauthorized` API scenarios that apply to every role.
- `createPreviewStore()` shared by React and MSW, persisted to `localStorage` and seeded from `?role=` / `?scenario=`.
- React bindings: `PermissionPreviewProvider`, `usePermission`, `useRole`, `useScenario`, `<Can>` and a development-only `<RoleSwitcher>`.
- MSW adapter `createHandlers()` (`permission-preview/msw`).
- Runnable example app (live demo on GitHub Pages), Storybook stories, Playwright acceptance tests and an install smoke test.

[Unreleased]: https://github.com/afshinhaghighat/permission-preview/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/afshinhaghighat/permission-preview/releases/tag/v0.1.0
