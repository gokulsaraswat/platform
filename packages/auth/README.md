# @gokulsaraswat/auth

Role helpers over Supabase `user_roles` (`hasRole`, `isSuperAdmin`,
`getUserRoles`), OAuth providers (`AUTH_PROVIDERS`, `signInWithProvider`,
`linkProvider`, identities), email magic link (`signInWithEmailLink`,
anyone can join, same redirect validation) and app access requests
(`ensureAppAccess`).
Peer: `@supabase/supabase-js@^2`. Full API: `docs/CONTRACTS.md` in the
platform repo.
Role checks fail closed on malformed rows; OAuth helpers validate provider + https `redirectTo`.
