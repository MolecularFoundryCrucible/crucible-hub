# Crucible Hub agent guide

This is the only agent instruction file in the repository. Human contributor rules live in [`CONTRIBUTING.md`](CONTRIBUTING.md) and apply to agents too.

<!-- intent-skills:start -->

## Skill loading

Load the narrowest matching skill before editing; skills supplement this guide and never authorize live actions.

| Change                                                  | Skill                                                           |
| ------------------------------------------------------- | --------------------------------------------------------------- |
| Links, navigation, and `useNavigate`                    | `@tanstack/router-core#router-core/navigation`                  |
| Route loaders, pending states, and preloading           | `@tanstack/router-core#router-core/data-loading`                |
| Search parameter validation and URL state               | `@tanstack/router-core#router-core/search-params`               |
| Code splitting                                          | `@tanstack/router-core#router-core/code-splitting`              |
| Not-found and error boundaries                          | `@tanstack/router-core#router-core/not-found-and-errors`        |
| Server rendering and streaming                          | `@tanstack/router-core#router-core/ssr`                         |
| Server functions and their validation                   | `@tanstack/start-client-core#start-core/server-functions`       |
| Server routes such as `/hub/health` and OAuth callbacks | `@tanstack/start-client-core#start-core/server-routes`          |
| Request and server-function middleware                  | `@tanstack/start-client-core#start-core/middleware`             |
| What runs on the server, the client, or both            | `@tanstack/start-client-core#start-core/execution-model`        |
| Sessions, cookies, and server-side auth primitives      | `@tanstack/start-client-core#start-core/auth-server-primitives` |

For `src/components/ui` primitives and `components.json`, use the official shadcn skill if you have it installed for your user; the primitives use Base UI ([decision 0006](docs/development/decisions/0006-use-base-ui-primitives.md)) and the CLI pinned in `package.json`. Agent skills are installed per user, never committed. Load a TanStack skill with `npm run skills:load -- <package>#<skill>`; these ship inside the installed packages, so they match `package-lock.json`. `npm run skills:list` shows the rest. TanStack Query and TanStack Form ship no skills; use their official documentation.

<!-- intent-skills:end -->

## Scope and authority

Crucible Hub is a TypeScript, React, and TanStack Start backend for the frontend of the Crucible API. Hub owns browser behavior, navigation, accessibility, design components, Hub sessions, Query state, API contract consumption, tests, and deployment configuration. `crucible-api` owns HTTP contracts, authorization, persistence, uploads, and scientific processing. Do not edit sibling repositories unless the user expands the scope; when another repository owns a required change, name the dependency.

Read only the sources relevant to the change:

- Product behavior: [`docs/overview.md`](docs/overview.md)
- Routes and page structure: [`docs/development/information-architecture.md`](docs/development/information-architecture.md)
- Runtime, security, and module boundaries: [`docs/development/architecture.md`](docs/development/architecture.md)
- Sign-in, sessions, and request protection: [`docs/development/authentication.md`](docs/development/authentication.md)
- Settings and the session store: [`docs/deployment/configuration.md`](docs/deployment/configuration.md)
- Visual and interaction rules: [`docs/development/design-system.md`](docs/development/design-system.md)
- API, Query, pagination, and invalidation: [`docs/development/api-integration.md`](docs/development/api-integration.md)
- Releases and deployment checks: [`docs/deployment/releases.md`](docs/deployment/releases.md)
- Durable choices: [`docs/development/decisions/`](docs/development/decisions/README.md)

A proposal or unmerged API contract is not accepted behavior.

## Repository layout

- `src/routes/`: route configuration only (search validation, loaders, head, and the page and pending components imported from `src/features/`)
- `src/features/`: product workflows and page composition
- `src/components/ui/`: controlled shadcn primitives
- `src/components/crucible/`: shared domain components and semantic icons
- `src/components/forms/`: the shared form kit (TanStack Form fields, identifier fields, discard-changes guard)
- `src/hooks/`: shared hooks, including account preferences
- `src/data/crucible/`: browser-safe models, Query ownership, fixtures, and adapters
- `src/server/crucible/`: server-only API transport and safe errors
- `src/generated/` and `contracts/`: generated client types and the pinned OpenAPI contract
- `src/lib/`: framework-free helpers (formatting, time zones, motion, keyboard)
- `tests/`: Playwright specs and build checks; unit tests sit beside their source
- `scripts/`: repository checks, the release script, and session-store tools
- `config/env/`: nonsecret settings for each `dev:<scenario>` script
- `deploy/compose/` and `migrations/`: the self-hosting bundle and session-store schema
- `docs/`: the overview, deployment guides, and development references, indexed in [`docs/README.md`](docs/README.md)
- `dev/`: untracked plans, specs, roadmaps, and requests to other teams
- Imports point down: routes, then features, then shared code (`components`, `hooks`), then `data`, `server`, and `lib`. Features may use each other; shared code never imports a feature or route, and `data`, `server`, and `lib` never import UI. ESLint enforces this.

## Architecture invariants

- The API authorizes every operation. Hub capabilities guide presentation but never grant access.
- Use stable MFIDs for routes, Query keys, history, pins, and relationships. Slugs are labels and lookup inputs.
- TanStack Query owns browser server state. Authenticated keys include server and account identity. Replace the Query client before another identity renders after account, server, logout, or credential changes.
- Keep credentials, sessions, and API transport in authenticated server functions or server-only modules. Every private server function authenticates independently.
- Hub is a backend for the frontend, not another domain backend. Do not recreate authorization, persistence, or scientific processing.
- Never hand-edit generated OpenAPI output. Use generated types and the server adapter, and surface contract mismatches explicitly.
- Collection rows must not replace richer detail cache entries. Preserve readable content during refresh failures and keep local failures within the affected row, field, file, or dialog.
- Project membership and resource ACLs are separate. Ordinary grants stop at `admin`; ownership changes use transfer operations.
- Preserve successful stages in multi-stage mutations and retry only incomplete work. Preview consequential operations before explicit confirmation when the API supports it.

## Interface rules

- Build through semantic tokens, shared UI primitives, Crucible domain components, then product screens. Feature code does not introduce hardcoded colors, typography, spacing, radii, shadows, breakpoints, z-index values, or motion durations.
- Feature screens prefer `src/components/crucible` components over raw `src/components/ui` primitives.
- Prefer semantic HTML and native behavior. Verify keyboard, focus, disabled, error, theme, and accessible-name states when changing a primitive.
- Never rely on color alone for resource type, lifecycle, permission, or state.
- Keep heavy optional code (graph canvas, ELK, forms, QR rendering) and its styles in on-demand chunks loaded with `React.lazy` or dynamic imports. Route search schemas and loader helpers live in modules without UI imports, because they load on every page, and page components read route state with `getRouteApi`. `npm run test:e2e` fails when sign-in or Home first-load size exceeds its budget.

## Recurring mistakes

- Server functions never forward browser-sent authority: `createCrucibleClient` refuses elevated authority unless the server-side Administrator view is on, so do not bypass it.
- Normalize external input before validating it: resolve a return-to path with `new URL` and check the resolved path, and decode cookie values with `decodeCookieValue`, never a bare `decodeURIComponent`.
- A read that must reach the API, such as after a `412` or a QR scan, passes `staleTime: 0` or invalidates first; otherwise `fetchQuery` returns cached data within the global 30-second stale time.
- Loading means pending and not errored; never treat missing data as loading, and wait for account preferences to settle before acting on an opt-out.
- Branch over a closed union with an exhaustive `switch` ending in `satisfies never`, not a trailing default branch.
- Parse API timestamps with `parseTimestamp` and format them in the viewer time zone through `src/lib/format.ts`, never `new Date(string)` or a bare `Intl.DateTimeFormat` in components.
- Expected failures such as a missing session throw typed errors (`HubSessionError`, `CrucibleResponseError`) that `safeCrucibleCall` maps to a status, not a bare `Error`.
- Decide keyboard handling from the event target, not from a `role="dialog"` existing anywhere: the docked preview pane is a non-modal dialog.
- Field controls take their ids from `fieldControlId(field)` or `useId`, not from `field.name` alone, so two forms on a page cannot collide; lint rejects `field.name` as an id.
- Check the primitive's own docs (`node_modules/@base-ui/react/docs`) before inventing a state pattern: a button waiting on a request takes `Button`'s `pending` prop (Base UI's `focusableWhenDisabled`), not `aria-busy` with a hand-rolled click guard.
- A rule stated in the docs gets a check, lint rule or test in the same change, and a doc that names a check states only what it enforces.

## Security and live systems

- Never read, print, log, commit, or report credentials, cookies, authorization codes, API keys, signed URLs, upload secrets, or secret paths.
- Never expose an API key to browser JavaScript or browser storage. Deployed Hubs use opaque browser cookies and shared server-side sessions.
- Normal requests never use a platform-administrator credential. Validate browser and server-function inputs independently and protect mutations with same-origin and CSRF checks.
- Do not call authenticated live APIs, mutate live records or infrastructure, upload files, review requests, deploy, publish, or run sibling integration tests without explicit authorization. Use local source, fixtures, and committed contracts for routine work.
- Changes involving stored browser data, retention, personal data, telemetry, cookies, credentials, uploads, or third-party hosts need a privacy review and a documentation update.

## Working in this repository

- Follow [`CONTRIBUTING.md`](CONTRIBUTING.md) for the pull-request workflow, changelog entries, Markdown style, and commands. Never commit to `main` directly, and do not switch branches, push, publish, deploy, tag, release, or reset unrelated work unless the user asks.
- Use strict TypeScript, schema validation, abort propagation, type inference, and established framework mechanisms. Keep changes focused: no speculative abstractions, unrelated refactors, or comments that restate the code.
- Update the document that owns changed behavior, and add a decision record for a durable architectural choice.
- Tracked docs describe the Hub as it is, for the people who deploy and develop it. Plans, specs, roadmaps, and requests to other teams go in `dev/`, never in `docs/`.
- Follow the testing rules in [`CONTRIBUTING.md`](CONTRIBUTING.md#tests): one layer per behavior, no styling, framework, or fixture tests, and the fewest tests that would fail without the change.
- Do not start a second `vite dev` server from this checkout while one may be running: they share the `node_modules/.vite` cache, and a re-optimization breaks the other server's dynamic imports. For ad hoc browser checks, run `npm run build`, then `node .output/server/index.mjs` on a spare port with `HUB_DATA_SOURCE=fixture` and `HUB_ENABLE_FIXTURES=true`.
- Run focused checks while iterating and checks proportional to the change before finishing; `npm run validate` is the complete gate. For documentation-only work, run `npm run docs:check` and `npm run format:check`; CI also runs `npm run secrets:check` (gitleaks over the Git history).
- When finishing, report the validation you ran, the changelog impact, unresolved dependencies, and cross-repository consequences.
