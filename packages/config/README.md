# @gokulsaraswat/config

Shared app IDs, live URLs, roles, hub `config.json` schema and portfolio data
schemas for the gokulsaraswat platform. Light subpaths avoid zod:
`@gokulsaraswat/config/apps`, `/roles`, `/access`; schemas live at `/hub` and
`/portfolio`. Full API: `docs/CONTRACTS.md` in the platform repo.
Hub/portfolio hrefs reject protocol-relative and credentialed URLs; constants are frozen.
`appDisplayNames` + `isAppId`/`isLiveAppId` + `siblingAppLinks(current)` give
every app the same cross-links to the other live apps.
