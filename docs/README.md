# Crucible Hub documentation

Start with the [overview](overview.md) for what the Hub does and for whom, then read the section for your role.

## Deploying the Hub

- [Self-hosting with Docker Compose](../deploy/compose/README.md): run a released image with its session database.
- [Configuration](deployment/configuration.md): data sources, every setting and secret, and the session store.
- [Releases](deployment/releases.md): cutting a release, the published image, and checks after a deployment.

## Developing the Hub

Read [`CONTRIBUTING.md`](../CONTRIBUTING.md) for setup, scenarios, tests, and pull requests, then the documents for the area you change:

- [Architecture](development/architecture.md): runtime and trust boundaries, modules, server state, writes, and validation gates.
- [API integration](development/api-integration.md): the pinned contract, server functions, errors, Query keys, pagination, and invalidation.
- [Authentication](development/authentication.md): sign-in, reauthentication, linked logins, sign-out, and request protection.
- [Information architecture](development/information-architecture.md): routes, navigation, and URL state.
- [Design system](development/design-system.md) and its [reference](development/design-system-reference.md): visual and interaction rules.
- [Design fixtures](development/design-fixtures.md): demo data and fixture scenarios.
- [Decisions](development/decisions/README.md): durable architecture choices and their history.

The [changelog](../CHANGELOG.md) records every release.
