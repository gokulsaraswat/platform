# @gokulsaraswat/config

## 0.3.0

### Minor Changes

- 19a9b76: Release the portfolio data-contract zod schemas (`portfolio.ts`, PLT-F-004) already on main but not yet published, so admin/portfolio can consume them from the package instead of copying shapes. Also adds `appLiveUrls`: canonical live URL per app for cross-links/hub tiles/embeds.

## 0.2.0

### Minor Changes

- auth: shared sign-in for every app. `AUTH_PROVIDERS` (Google, GitHub), `isAuthProviderId`, `signInWithProvider`, `linkProvider`, `listIdentities`, `unlinkProvider` (throws `IdentityError` `last_identity` / `identity_not_found`), `requestAppAccess` (`request_access` RPC) and `ensureAppAccess` (member/admin/pending/denied/none). config: new app id `converter` (gokul-omni-converter), `AccessRequest` row type and `accessRequestStatuses`.

## 0.1.0

### Minor Changes

- 4c4b260: config: app ids, roles, `UserRole` row type, hub `config.json` zod schema (`parseHubConfig`). auth: `hasRole`, `isSuperAdmin`, `getUserRoles` over Supabase `user_roles`.
