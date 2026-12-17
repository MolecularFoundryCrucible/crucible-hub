# Configuration

This document lists the settings a Hub deployment reads, where secrets come from, and how the session store works. The [self-hosting guide](../../deploy/compose/README.md) shows them in a Docker Compose deployment, and [authentication](../development/authentication.md) describes sign-in and request protection.

## Data sources

`HUB_DATA_SOURCE` has no default; an unset or unknown value fails closed with a configuration error and never falls back to fixtures.

| Value      | Use                            | Authority                                                            |
| ---------- | ------------------------------ | -------------------------------------------------------------------- |
| `hub-auth` | Deployments and sign-in work   | The signed-in person's OAuth tokens, held in the server session      |
| `api`      | Development against a live API | A developer's own user-scoped `CRUCIBLE_API_KEY`                     |
| `fixture`  | Design, tests, and demos       | Built-in demo data; production also needs `HUB_ENABLE_FIXTURES=true` |

Feature routes, Queries, and mutations call the same validated server functions in every mode; only the server adapter changes how it obtains authority. Routes, components, query keys, and feature types stay credential-unaware.

## Settings

| Setting                         | Meaning                                                                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CRUCIBLE_API_BASE_URL`         | API base URL the Hub server calls. HTTPS, HTTP on a loopback host, or, with `HUB_API_ALLOW_HTTP=true`, HTTP to a container name or private address.                                                                 |
| `HUB_AUTH_PUBLIC_API_URL`       | API base URL browsers use for sign-in, when it differs from the server URL. HTTPS, or HTTP on a loopback host.                                                                                                      |
| `HUB_AUTH_CALLBACK_URI`         | Exact `/hub/auth/callback` URL; its origin is the public Hub origin. HTTPS, or HTTP on a loopback host. Defaults to `http://127.0.0.1:3000/hub/auth/callback`.                                                      |
| `HUB_AUTH_CLIENT_SECRET`        | Client secret shared with the API.                                                                                                                                                                                  |
| `HUB_AUTH_PRODUCTION_ENABLED`   | Must be `true` for sign-in when `NODE_ENV=production`.                                                                                                                                                              |
| `HUB_AUTH_SESSION_MODE`         | `postgres`, required in production.                                                                                                                                                                                 |
| `HUB_SESSION_KEYS`              | Session encryption key ring (see below).                                                                                                                                                                            |
| `HUB_SESSION_DATABASE_URL`      | Any Postgres database. `HUB_SESSION_DATABASE_PASSWORD` fills in a URL that names no password.                                                                                                                       |
| `HUB_SESSION_DATABASE_INSTANCE` | Cloud SQL instance connection name, used instead of a URL with `HUB_SESSION_DATABASE_PASSWORD`, `HUB_SESSION_DATABASE_NAME` (default `crucible_hub`), and `HUB_SESSION_DATABASE_USER` (default `crucible_hub_app`). |
| `HUB_TRUSTED_PROXY_HOPS`        | Proxies that append to `X-Forwarded-For` (default 1). The sign-in rate limit uses the entry that many places from the right; 0 uses the socket address.                                                             |

Cookies drop `Secure` only when the callback is plain HTTP on a loopback host. `HUB_AUTH_CLIENT_SECRET`, `HUB_SESSION_KEYS`, `HUB_SESSION_DATABASE_URL`, `HUB_SESSION_DATABASE_PASSWORD`, and `CRUCIBLE_API_KEY` are read from exactly one of the file named by `NAME_FILE`, `/run/secrets/NAME`, or the `NAME` variable, as the Crucible API does; the Hub refuses to start when one is given more than one way, and a blank value counts as unset. The session-store scripts follow the same rule. Keep these values in managed secrets, out of git, browser configuration, command output, and logs.

## Session store

The Postgres store keeps every record in `hub.session_entries` in the Hub-owned `crucible_hub` database. The Hub connects as `crucible_hub_app`, which can read and write rows but cannot change the schema. Migrations in `migrations/session-store` run as `crucible_hub_owner` through `scripts/migrate-session-store.mjs`; for a Hub-owned database, `scripts/setup-session-store.mjs` also creates both roles (the owner cannot sign in) and the `hub` schema from an administrator connection. The hosted pilot connects to Cloud SQL through the [Cloud SQL Node.js connector](https://github.com/GoogleCloudPlatform/cloud-sql-nodejs-connector); [self-hosting](../../deploy/compose/README.md) runs its own PostgreSQL.

- Session records and login transactions use authenticated encryption under opaque, hashed keys, so the database holds no readable token. Expired rows are ignored on read and deleted in the background.
- `HUB_SESSION_KEYS` is a comma-separated ring of `id:<base64url 32-byte key>` entries. The first key encrypts; every listed key decrypts. Keep an old key for at least the 30-day absolute session lifetime when rotating.
- Sessions expire after 7 days idle or 30 days absolute, and the session cookie persists for the absolute lifetime. The Administrator view returns to standard access 12 hours after it is turned on.
- Refresh claims are atomic across instances and lapse after 30 seconds. A request that waits on another instance's refresh too long reports a retryable error and keeps the session. A lost or uncertain refresh closes the session rather than reusing a possibly spent token, except a `429`, which keeps the session and its current access token and waits for `Retry-After`.
- Callback consumption, cancellation, session creation, Administrator-view rotation, and logout are single statements or row-locked transactions. Store failures fail closed and never fall back to process memory or fixtures.
- `/hub/health` returns 503 while the store cannot read the session table.
