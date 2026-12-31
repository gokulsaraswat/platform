# platform

Shared packages and MASTER docs for the gokulsaraswat multi-repo platform
(admin, gokulmobilize, bestportofolio, Progress/GSpace, later Markdown-studio and checkers-gym-management).

## Status
`@gokulsaraswat/ui` 0.2.0, `@gokulsaraswat/config` 0.3.0 (portfolio data schemas + `appLiveUrls`), `@gokulsaraswat/auth` 0.2.1 and `@gokulsaraswat/mdx` 0.1.0 published / 0.1.1 prepared locally (17-component MDX registry), published to GitHub Packages by the Release workflow on push to `main` (ui adds design system v2 at `@gokulsaraswat/ui/v2`).
Live status: [WORKLOG.md](WORKLOG.md). All repos: [docs/WORKLOG.md](docs/WORKLOG.md).

## Layout
- `packages/config`: `@gokulsaraswat/config` (app ids, roles, hub `config.json` schema, portfolio data schemas).
- `packages/auth`: `@gokulsaraswat/auth` (role helpers over Supabase `user_roles`).
- `packages/ui`: `@gokulsaraswat/ui` (`tokens.css`, `tailwind.css`, `styles.css`, `Footer`, `LegalPage`; v2 design system at `./v2`). `packages/mdx`: `@gokulsaraswat/mdx` allowlisted MDX component registry. API: [docs/CONTRACTS.md](docs/CONTRACTS.md).
- `docs/`: master docs: [WORKLOG](docs/WORKLOG.md), [CONTRACTS](docs/CONTRACTS.md), [ARCHITECTURE](docs/ARCHITECTURE.md), [REPO-KIT](docs/REPO-KIT.md), [PROMPTS](docs/PROMPTS.md), [CONSUMER-BUMPS](docs/CONSUMER-BUMPS.md) (per-repo bump commands + MDX chain state).
- `.changeset/`: versioning (Changesets).

## Commands
Requires Node 24+ and npm 11+.
```bash
npm install
```
```bash
npm run build
```
```bash
npm run lint
```
```bash
npm test
```
Root scripts run each workspace's script. `npm test` builds first.
Add a changeset for any published-package change:
```bash
npx changeset
```
Release: version locally, then push; `.github/workflows/release.yml` publishes.
```bash
npx changeset version
```
Install in another repo: see the `.npmrc` in [docs/CONTRACTS.md](docs/CONTRACTS.md).

## Env vars
None. See [.env.example](.env.example).

## Contributing
Agents: start at [AGENTS.md](AGENTS.md). People: [COLLABORATORS.md](COLLABORATORS.md). License: all rights reserved ([LICENSE](LICENSE)).
