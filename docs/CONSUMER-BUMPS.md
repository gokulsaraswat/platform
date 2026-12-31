# Consumer bump readiness (2026-12-31)

Published (GitHub Packages, tags verified on origin): `@gokulsaraswat/ui@0.2.0`,
`@gokulsaraswat/config@0.3.0`, `@gokulsaraswat/auth@0.2.1`,
`@gokulsaraswat/mdx@0.1.0`. Prepared locally, NOT yet published: `mdx@0.1.1` (a959510 + audit fixes,
`^0.1.0` covers it once published), config minor (subpaths + href
validation), auth patch (fail-closed roles/OAuth validation; imports
config subpaths, so it must publish with/after the config minor —
changeset version updates its internal config range), ui patch.

Rule that breaks builds if ignored: **never edit `package.json` alone.**
Every bump must run `npm install` with a `read:packages` token in
`NODE_AUTH_TOKEN` so `package-lock.json` updates in the same commit, or
CI/Vercel `npm ci` fails on the lock mismatch. All four JS consumers already
have the correct `.npmrc` (scope -> `npm.pkg.github.com`,
`_authToken=${NODE_AUTH_TOKEN}`); verified 2026-12-31 in admin,
gokulmobilize, GSpace, bestportofolio. Vercel projects need `NODE_AUTH_TOKEN`
set in the project env for the install step (admin/gokulmobilize/portfolio
already build with it; re-check after adding a new package dependency).

## Per-repo state and exact bump

| Repo | Current deps | Target | Command (with token) | Notes |
|---|---|---|---|---|
| admin (Super Admin) | auth `^0.2.0`, config `^0.2.0`, ui `^0.1.0` | auth `^0.2.1`, config `^0.3.0` | `npm i @gokulsaraswat/auth@^0.2.1 @gokulsaraswat/config@^0.3.0` | ui `^0.2.0` only with the v2 redesign (opt-in, CONTRACTS). Add `@gokulsaraswat/mdx@^0.1.0` when Super Admin gets an MDX review surface (none today — see chain gaps). |
| gokulmobilize | auth `^0.2.0`, config `^0.2.0`, ui `^0.1.0` | auth `^0.2.1`, config `^0.3.0` | `npm i @gokulsaraswat/auth@^0.2.1 @gokulsaraswat/config@^0.3.0` | Same ui v2 opt-in rule. No mdx need (hub renders no MDX). |
| GSpace | auth `^0.2.0`, config `^0.2.0` | auth `^0.2.1`, config `^0.3.0` | `npm i @gokulsaraswat/auth@^0.2.1 @gokulsaraswat/config@^0.3.0` | No ui/mdx dep today. |
| bestportofolio | ui `^0.1.0` only | add mdx `^0.1.0`, config `^0.3.0` | `npm i @gokulsaraswat/mdx@^0.1.0 @gokulsaraswat/config@^0.3.0` | Then replace the local mirror in `src/lib/mdx.ts` (`MDX_COMPONENT_NAMES`, snippets) with imports from `@gokulsaraswat/mdx`; keep legacy aliases Code/Video/DataTable + JSON-prop reading in the renderer. ui v2 opt-in separately. |
| Markdown-studio (InkForge) | none (static, no build) | mirror only | — | Palette/snippets in `js/inkforge.js` must stay byte-identical to registry snippets; verified identical for all 17 on 2026-12-31. Any registry change = same-day mirror edit + its tests. |

Why the ranges above are safe: config 0.3.0 is additive (portfolio schemas,
`appLiveUrls`); auth 0.2.1 only moves its internal config dep to `^0.3.0`;
mdx is a new package. Nothing renamed/removed. `^0.2.0` does **not** admit
config 0.3.0 (0.x caret), so the range edit is required, not just a lock
refresh.

## Verify after each bump

1. `npm ci` clean, then the repo's build + tests.
2. Commit `package.json` + `package-lock.json` together; push `main`.
3. Confirm the Vercel/Pages deploy for that commit is READY and the live
   site answers 200 (portfolio `/`, admin `/login`, mobilize `/apps/`).
4. Portfolio only: open a blog/course page containing each MDX component
   family (embed, Chart, Quiz, Steps/Timeline, Accordion) and confirm the
   registry import did not change rendering; admin insert bar still lists
   20 snippets (17 registry + 3 legacy).

## MDX sync chain — verified state (2026-12-31)

Chain: registry (`packages/mdx`) -> InkForge palette -> MDX document ->
portfolio renderer -> Super Admin review -> chatbot hints.

- **Names: consistent.** Registry 17 = InkForge palette 17 (snippets
  byte-identical, preview case for every name) = portfolio
  `MDX_COMPONENT_NAMES` 17 + legacy Code/Video/DataTable, renderer map 20,
  admin insert snippets 20, MDX enable/disable toggles generated from the
  same name list.
- **Props: registry shape renders everywhere.** Portfolio additionally
  accepts legacy JSON props on read (Chart `unit`/`type:"line"`/data array,
  Quiz `explanation`/numeric answer, Timeline `items`, Calendar
  `year`/`month`/`events`, Callout `info`/`success`, YouTube `url`, Table
  `title`). InkForge preview accepts a few extras too (Tweet `id`, CodePen
  `user`/`slug`, Table `title`, Quiz `title`). `validateMdxProps` flags all
  of these as unknown/invalid at authoring time — by design; never gate
  rendering of stored content on it.
- **Known mismatches:**
  1. ~~Portfolio `Timeline` ignores registry `title`; admin snippets teach
     legacy JSON shapes.~~ Fixed in prepared portfolio commits (Timeline
     title rendered, snippets teach registry string shapes); live after
     that push.
  2. Super Admin (admin repo) has **no MDX surface at all** (no registry
     import, no review UI); review/insert/toggles live in the portfolio
     admin today. Chain step is aspirational until admin adds it.
  3. Chatbot hints exist only in the registry (`chatbotHint`,
     `getMdxChatbotHint`, incl. legacy `Code`); no consumer reads them yet.
     Portfolio RAG uses `contentToPlainText` (strips tags, drops
     `url`/`id`/`src`/`answer`/`value`, drops Mermaid/Code raw children).
     Wire hints into ingest when portfolio adopts the package.
  4. Renderer extras `validateMdxProps` rejects by design (author the
     registry shape): InkForge relative Image `src` (portfolio renders
     https only), Tweet `id`, CodePen `user`/`slug` + `details`/`embed`
     paths, Spotify `intl-*` locale prefix and `podcast` type, www.x.com.
     Embed validation is the intersection of both renderers, so validated
     content renders in InkForge preview and portfolio alike.
- **Install smoke:** `.github/workflows/install-smoke.yml` installs all
  four published packages into a scratch consumer and checks the MDX
  registry (17 unique names, hints present, every snippet validates,
  unknown prop flagged) plus type-checks against the declarations.
