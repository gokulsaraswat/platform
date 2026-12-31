import type { SupabaseClient, UserIdentity } from '@supabase/supabase-js';

/** A sign-in method attached to the user, e.g. `google`, `github` or `email`. */
export interface LinkedIdentity {
  provider: string;
  /** Pass to `unlinkProvider`. Same as `UserIdentity.identity_id`. */
  identityId: string;
  email: string | null;
  createdAt: string | null;
  raw: UserIdentity;
}

export type IdentityErrorCode = 'last_identity' | 'identity_not_found';

/** Thrown by `unlinkProvider` before anything is removed. */
export class IdentityError extends Error {
  readonly code: IdentityErrorCode;

  constructor(code: IdentityErrorCode, message: string) {
    super(message);
    this.name = 'IdentityError';
    this.code = code;
  }
}

// Same address rule as access rows: UIs render/mailto-link this email, so a
// value with spaces, '?' or recipient separators is unknown, not an address.
const cleanEmail = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const email = v.trim();
  return email.length <= 320 && !/%(?:25)*(2c|3b|26|3f|23|2f|5c|40|0d|0a)/i.test(email) && /^[^\s@<>?,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+@[^\s@<>?,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+$/.test(email) ? email : null; // bidi/encoded separators spoof or split the rendered address
};

// Date.parse rolls impossible ISO dates over ('2026-02-30' -> Mar 2); verify
// the calendar component so createdAt never displays a different day.
const cleanStamp = (v: unknown): string | null => {
  // Same ISO-with-offset shape as access rows: a locale string parses in
  // the viewer's timezone and displays a different day; 24:00 rolls over.
  if (typeof v !== 'string' || v.length > 64 || Number.isNaN(Date.parse(v)) ||
      !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/.test(v)) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (!m) return null;
  // Date.UTC maps years 0-99 to 1900-1999; setUTCFullYear does not.
  const d = new Date(0);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCFullYear(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? v : null;
};

const normalize = (raw: UserIdentity): LinkedIdentity => ({
  provider: raw.provider.trim(),
  identityId: raw.identity_id,
  email: cleanEmail(raw.identity_data?.email),
  // A non-string created_at (stale/foreign payload) used to crash the
  // sort below on .localeCompare; it is unknown, not a date.
  createdAt: cleanStamp(raw.created_at),
  raw,
});

/** Sign-in methods of the signed-in user, oldest first. Throws the Supabase error (e.g. when signed out). */
export async function listIdentities(client: SupabaseClient): Promise<LinkedIdentity[]> {
  const { data, error } = await client.auth.getUserIdentities();
  if (error) throw error;
  const seen = new Set<string>();
  return (Array.isArray(data?.identities) ? data.identities : [])
    .filter((raw) => raw && typeof raw.provider === 'string' &&
      // Zero-width/bidi-mark-only provider/id render invisible in the
      // linked-accounts list (trim alone passes them).
      raw.provider.replace(/[\u200b-\u200d\u2060\ufeff\u00ad\u061c\u200e\u200f]/g, '').trim() && raw.provider.length <= 64 &&
      // eslint-disable-next-line no-control-regex
      !/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(raw.provider) &&
      typeof raw.identity_id === 'string' &&
      raw.identity_id.replace(/[\u200b-\u200d\u2060\ufeff\u00ad\u061c\u200e\u200f]/g, '').trim() &&
      raw.identity_id.length <= 128 &&
      raw.identity_id === raw.identity_id.trim() &&
      // eslint-disable-next-line no-control-regex
      !/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(raw.identity_id) &&
      // Duplicate rows for one identity would inflate the count
      // unlinkProvider's last-identity guard relies on.
      !seen.has(raw.identity_id) && (seen.add(raw.identity_id), true))
    .map(normalize)
    // Sort by instant, not string: '2026-01-01T00:00:00+05:00' is earlier
    // than '2025-12-31T20:00:00Z' but sorts after it lexicographically.
    // Unknown stamps first, matching the old empty-string order.
    .sort((a, b) => (a.createdAt ? Date.parse(a.createdAt) : -Infinity) - (b.createdAt ? Date.parse(b.createdAt) : -Infinity));
}

/**
 * Removes one sign-in method. Re-reads the user's identities first and throws `IdentityError`
 * with `last_identity` if it is the only one, or `identity_not_found` if it is not linked.
 */
export async function unlinkProvider(client: SupabaseClient, identity: Pick<LinkedIdentity, 'identityId'>): Promise<void> {
  const current = await listIdentities(client);
  const target = current.find((i) => i.identityId === identity?.identityId);
  if (!target) throw new IdentityError('identity_not_found', 'That sign-in method is not linked to this account');
  if (current.length < 2) throw new IdentityError('last_identity', 'Cannot remove the only sign-in method');
  const { error } = await client.auth.unlinkIdentity(target.raw);
  if (error) throw error;
}
