# Authentication and sessions

This document owns how the Hub signs people in, keeps sessions, and protects requests. Data sources, settings, and the session store are in [configuration](../deployment/configuration.md). [Decision 0002](decisions/0002-server-side-session-boundary.md) records the server-side session boundary and [decision 0033](decisions/0033-use-existing-cloud-sql-for-shared-hub-sessions.md) the Postgres store. Endpoint shapes belong to the pinned contract in [`contracts/`](../../contracts/) and the generated types in `src/generated/`.

## Development scenarios

The `npm run dev:<scenario>` scripts (`scripts/dev-scenario.mjs`) load nonsecret settings from [`config/env/`](../../config/env/) and pass credentials only to the server process, never through Vite's public variables. [`CONTRIBUTING.md`](../../CONTRIBUTING.md#development-scenarios) lists the scenarios and the credential file each one reads.

### API-key mode

API-key mode is the supported way to run a dev server against a live API without setting up sign-in. The `dev:api-*` scripts set `HUB_DATA_SOURCE=api` and read the developer's own `CRUCIBLE_API_KEY`. The key is read only by server-only code, is applied only by the generated server client, and never reaches HTML, server-function responses, hydration, storage, URLs, logs, errors, or telemetry. The Hub acts as that person and can change real data, so prefer staging and use `dev:api-main` only deliberately. This mode does not exercise sign-in, session cookies, or logout, and it is refused when `NODE_ENV=production`. It must not grow refresh, rotation, persistence, impersonation, or browser-login behavior.

Without the Postgres store (API-key mode, fixtures, and development sign-in without a database), the Administrator view is a browser-session `HttpOnly`, `SameSite=Lax` intent cookie. It holds no credential and grants nothing: the API checks the caller's own authority on every elevated request. With the Postgres store the intent lives in the server session.

### Sign-in scenarios

`dev:orcid-local` and `dev:orcid-staging` exercise the real sign-in flow. The API must list the exact Hub callback among its allowed redirects, and each provider's own callback must be registered with that provider. For a local HTTPS API, put its certificate in `NODE_EXTRA_CA_CERTS` in the scenario's credential file; never disable certificate verification.

The callback origin must match the address in the browser exactly. `dev:orcid-staging` defaults to `http://localhost:3000/hub/auth/callback`; from another machine, forward the port with `ssh -L 3000:127.0.0.1:3000 <workstation>` and browse `http://localhost:3000/hub/`. To reach a workstation through a private HTTPS name such as Tailscale Serve, set `HUB_AUTH_PUBLIC_API_URL` and `HUB_AUTH_CALLBACK_URI` to that name in the scenario's gitignored `.env.orcid-*.local` file, register the same callback with the API, and, for uploads, allow the origin in the bucket CORS policy. A browser redirect to `127.0.0.1` reaches the browser's own device, not the Hub host, so a remote browser always needs one of these two approaches.

Without a session store, local sign-in keeps sessions in process memory, so a Hub restart signs everyone out.

## Sign-in

- The API's `/oauth/authorize` page is the only place to choose a sign-in method. The Hub's `/auth/sign-in` page has a single Sign in button and is shown only after signing out, after a sign-in that ended with `access_denied` (cancelled, or refused by the API) with "You weren't signed in.", or when a session ends in another tab; after signing out it notes that an ORCID session may still be active.
- The Hub stores random state and an S256 PKCE verifier for ten minutes, sets a short-lived host-only `HttpOnly`, `SameSite=Lax` transaction cookie, and redirects to the API's `/oauth/authorize`. Sign-in is always a full-page redirect.
- The callback checks `state`, then requires `iss` to equal the public API URL (RFC 9207), consumes the transaction, exchanges the code at `/oauth/token` with HTTP Basic client authentication, replaces any previous session, and redirects to the validated `/hub/` destination on the public Hub origin so the code never appears in the final URL.
- A callback carrying `error` ends the transaction without an exchange: `login_required` shows the different-account page, `temporarily_unavailable` and `server_error` show an unavailable page, and anything else offers Try again. Logs record only allowlisted error values and categorized reasons, never codes, state, cookies, or tokens.
- The browser keeps only an opaque session cookie scoped to `/hub`. The server sends bearer authority and an explicit privilege mode, refreshes with the `refresh_token` grant once per session at a time, and revokes the refresh token on sign-out. Changing the Administrator view rotates the session ID. A stored session that cannot be decrypted, such as one sealed with a removed key, counts as signed out.
- A first sign-in through a provider reviews the profile on the API before the account exists; leaving that page returns to the Hub sign-in page. Email is self-asserted, so Hub identifies people only by unique ID.

### Reauthentication

An API step-up challenge (`401` with `WWW-Authenticate` error `insufficient_user_authentication`) is not an expired session: the Hub neither refreshes nor ends the session and reports a reauthentication-required error. Actions wrapped in `withReauthentication` open a pop-up login with `max_age=0` and `required_user` set to the current account. The pop-up returns to `/hub/reauthenticated`, which announces completion on a same-origin `BroadcastChannel` and closes, and the action repeats once. If the pop-up is blocked or closed, the error shows why a recent sign-in is needed, and in a dialog the main button becomes Sign in again: it opens the pop-up from the click and repeats the action once the sign-in finishes, or falls back to a full-page login that does not resume the action or persist drafts. Outside a dialog the notice carries its own Sign in again button. Because `required_user` passes through the browser unsigned, the Hub also checks that the returning account matches and that `auth_time` is no earlier than the start of that login (30 seconds of tolerance); otherwise it revokes the new tokens, keeps the existing session, and shows an error.

The opener treats the pop-up as cancelled once `popup.closed` stays true for half a second. A provider that enforces `Cross-Origin-Opener-Policy: same-origin` makes `popup.closed` read true while the pop-up is still open, so the action would fail with the Sign in again prompt and the person would sign in twice. ORCID sends no COOP header, and Google and Microsoft only send it as report-only (checked December 2026). Before adding a sign-in method whose provider enforces COOP, make the `BroadcastChannel` message the only completion signal and replace the closed check with a timeout.

### Linked logins and approvals

The account page lists the person's logins from the API. Adding a login needs a fresh sign-in, stores a ten-minute link transaction tied to the current session, uses `<public Hub origin>/hub/auth/link/callback` (which the API must also allow), and follows the API's returned address only if it is on the public API URL. On wide screens with a mouse, the sign-in with the provider, including any fresh Hub sign-in, runs in a popup at `/hub/account-link` while the account page stays in place: the page records the attempt in local storage, the popup refuses to start without it and marks itself in session storage, and the callback always returns to `/hub/account-link`. There a marked popup reports the outcome over a `BroadcastChannel` tagged with the attempt and closes, even when the link transaction is gone, and a full-page link continues to the account page. Provider pages sever the popup from its opener, so the account page waits with a Cancel button instead of watching the window. A blocked popup, a narrow window or a touch screen uses the full-page redirect. The API shows the login and the account it joins on its own page; when the person adds it, the link callback confirms it with `POST /oauth/link/confirm` (`201` added, `200` already on the account and now verified), and a refusal or cancel on that page returns as an `error` the account page explains. Removing a login needs a fresh sign-in, is disabled for the only login, and ends the person's other Hub sessions. In Administrator view, administrators can see and remove another person's logins (ending all of that person's sessions) but never add them, and can approve or reject accounts waiting for approval. A waiting account never receives a Hub session.

## Sign-out

Sign-out requires an exact `Origin` match with the public Hub origin and rejects missing, null, or foreign origins. It snapshots the refresh token, closes the local session without waiting for a pending refresh, cancels any pending login transaction, clears both auth cookies and the Administrator view, attempts revocation, and redirects to the sign-in page with a signed-out message or a warning that revocation could not be confirmed. A browser tab message sends other open Hub tabs to sign-in, and a session-identity check catches background tabs when they become visible or return from the back-forward cache. Neither writes identity data to browser storage. Signing out of the Hub does not end the provider's session.

## Request protection

- TanStack Start's CSRF middleware covers every non-safe request method, including server routes, and compares the browser origin with the public Hub origin in sign-in mode.
- Authenticated HTML uses `Cache-Control: private, no-store`, and private server functions set `no-store` independently.
- Request middleware in `src/start.ts` sets `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: same-origin`. OAuth redirects use `Referrer-Policy: no-referrer` and `no-store`.
- Protected routes redirect to `/hub/auth/login` on the public Hub origin when no session exists, so the browser goes straight to the API's sign-in page; the attempted path is validated as a same-origin `/hub/` destination and restored after sign-in.

A stricter script policy would need report-only validation against TanStack's SSR scripts and the theme initializer first.

## Ownership

`crucible-api` owns token issuance, user-authority semantics, credential lifecycle, refresh, and revocation. Hub owns login orchestration, sessions, cookie policy, private-function authentication, Query-client isolation, and safe browser errors. Deployment operations own HTTPS termination, proxy trust, session-store availability, and key management.
