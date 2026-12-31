import type { SupabaseClient } from '@supabase/supabase-js';
import { accessRequestStatuses, type AccessRequest } from '@gokulsaraswat/config/access';
import { appIds, type AppId } from '@gokulsaraswat/config/apps';
import type { UserRole } from '@gokulsaraswat/config/roles';
import { getUserRoles } from './client.js';
import { hasRole } from './roles.js';

function assertApp(app: AppId): void {
  // Fail before the RPC: an unknown app would otherwise file (or read) a
  // request the contract does not know, surfacing as a confusing DB error.
  if (!(appIds as readonly string[]).includes(app))
    // Capped/control-stripped/null-prototype-safe echo, like mdx errors.
    // eslint-disable-next-line no-control-regex
    throw new TypeError(`Unknown app: ${[...(typeof app === 'string' ? app : typeof app).slice(0, 128)].map((ch) => (/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(ch) ? ' ' : ch)).slice(0, 64).join('')}`);
}

/** A returned row only counts in the contract shape, for the app asked about. */
function asAccessRequest(data: unknown, app: AppId): AccessRequest {
  const row = data as Partial<AccessRequest> | null;
  // Display fields are rendered by admin UIs: cap them like the email, so a
  // foreign row cannot ship a megabyte name/decided-by into the screen.
  const nullableString = (v: unknown): boolean => v === null || v === undefined ||
    // eslint-disable-next-line no-control-regex
    (typeof v === 'string' && v.length <= 320 && !/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(v));
  // Admin UIs format these stamps with Intl/Date: an unparseable string
  // throws RangeError there and errors the whole requests screen.
  // Date.parse rolls impossible ISO dates over ('2026-02-30' -> Mar 2), so an
  // admin UI would display a different day than the row carries; verify the
  // calendar date component round-trips when one is present.
  const dateString = (v: unknown): boolean => {
    // timestamptz JSON is ISO with an offset; a bare date / locale string
    // parses in the admin's timezone and displays a different day.
    if (typeof v !== 'string' || v.length > 64 || Number.isNaN(Date.parse(v)) ||
        !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/.test(v)) return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
    if (!m) return true;
    // Date.UTC maps years 0-99 to 1900-1999; setUTCFullYear does not.
    const d = new Date(0);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCFullYear(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
  };
  if (!row || typeof row !== 'object' || row.app !== app || typeof row.user_id !== 'string' || !row.user_id ||
      !(accessRequestStatuses as readonly string[]).includes(row.status ?? '') ||
      // The rest of the row is rendered by admin UIs (email, requested
      // role, decision stamps): a cast-trusted 'super_admin'
      // requested_role or object email must not pass as contract data.
      typeof row.id !== 'string' || !row.id || row.id.length > 128 || row.user_id.length > 128 ||
      // Ids are compared/rendered verbatim: padded/control/bidi ids are
      // not the contract shape (same rule as user_roles rows).
      row.id !== row.id.trim() || row.user_id !== row.user_id.trim() ||
      // eslint-disable-next-line no-control-regex
      /[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(row.id) ||
      // eslint-disable-next-line no-control-regex
      /[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(row.user_id) ||
      // Email is rendered (and mailto-linked) by admin UIs: a value with
      // spaces/'?'/'<>' is not an address and must not pass as one.
      typeof row.email !== 'string' || row.email.trim().length > 320 ||
      // Comma/semicolon/ampersand would split a mailto: link built from this
      // address into extra recipients ('a,b@c' mails 'a' too).
      !/^[^\s@<>?,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+@[^\s@<>?,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+$/.test(row.email.trim()) ||
      // Encoded separators (%2c) decode in mail clients like raw ones.
      /%(?:25)*(2c|3b|26|3f|23|2f|5c|40|0d|0a)/i.test(row.email.trim()) ||
      (row.requested_role !== 'member' && row.requested_role !== 'admin') ||
      !dateString(row.created_at) ||
      !nullableString(row.name) || !(row.decided_at == null || dateString(row.decided_at)) || !nullableString(row.decided_by))
    throw new Error(`Malformed access request returned for ${app}`);
  // Normalise blank display fields so admin UIs never render empty
  // name/decided-by cells for rows that carry whitespace instead of null.
  const clean = (v: unknown): string | null => (typeof v === 'string' && v.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').trim() ? v.trim() : null);
  // Explicit contract fields only: readRequest selects *, so spreading the
  // row would ship any extra/future column to admin UIs as trusted data.
  const r = row as AccessRequest;
  return {
    id: r.id, user_id: r.user_id, app: r.app, email: r.email.trim(),
    name: clean(r.name), status: r.status, requested_role: r.requested_role,
    created_at: r.created_at,
    decided_at: typeof r.decided_at === 'string' ? r.decided_at : null,
    decided_by: clean(r.decided_by),
  };
}

/** Files the signed-in user's `member` request for `app` (`request_access` RPC); returns the existing row unchanged if there is one. */
export async function requestAppAccess(client: SupabaseClient, app: AppId): Promise<AccessRequest> {
  assertApp(app);
  const { data, error } = await client.rpc('request_access', { p_app: app });
  if (error) throw error;
  return asAccessRequest(data, app);
}

/** `admin` includes super admins. `none`: no role and no request (only with `fileRequest: false`), or approved but the role was removed since. */
export type AppAccessStatus = 'admin' | 'member' | 'pending' | 'denied' | 'none';

export interface AppAccess {
  status: AppAccessStatus;
  roles: UserRole[];
  request: AccessRequest | null;
}

export interface EnsureAppAccessOptions {
  /** Default true: file a request when the user has no role and none exists. False only reads. */
  fileRequest?: boolean;
}

async function readRequest(client: SupabaseClient, userId: string, app: AppId): Promise<AccessRequest | null> {
  const { data, error } = await client.from('access_requests').select('*').eq('user_id', userId).eq('app', app).maybeSingle();
  if (error) throw error;
  if (data == null) return null;
  const request = asAccessRequest(data, app);
  // An admin-readable policy could return more than asked; never surface
  // another user's request as this user's standing.
  if (request.user_id !== userId) throw new Error(`Malformed access request returned for ${app}`);
  return request;
}

function statusOf(request: AccessRequest | null): AppAccessStatus {
  if (request?.status === 'pending') return 'pending';
  if (request?.status === 'denied') return 'denied';
  return 'none';
}

/**
 * Where a signed-in user stands in `app`. Members and admins get `request: null`; anyone else
 * gets their request, filed now if there was none. Shapes the UI only; RLS is the enforcement.
 * `userId` must be the signed-in user's id: roles are read for it, while a filed
 * request is always filed for `auth.uid()` by the RPC.
 */
export async function ensureAppAccess(
  client: SupabaseClient,
  userId: string,
  app: AppId,
  options: EnsureAppAccessOptions = {},
): Promise<AppAccess> {
  if (options != null && (typeof options !== 'object' || Array.isArray(options)))
    throw new TypeError('options must be an object');
  const { fileRequest = true } = options ?? {};
  if (typeof fileRequest !== 'boolean') throw new TypeError('fileRequest must be a boolean');
  assertApp(app);
  if (typeof userId !== 'string' || !userId || userId.length > 128 || userId !== userId.trim() ||
      [...userId].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f))
    throw new TypeError('userId must be the signed-in user id');
  const roles = await getUserRoles(client, userId);
  if (hasRole(roles, app, 'admin')) return { status: 'admin', roles, request: null };
  if (hasRole(roles, app, 'member')) return { status: 'member', roles, request: null };
  const request = fileRequest ? await requestAppAccess(client, app) : await readRequest(client, userId, app);
  // The filed row gets the same foreign-row check as the read path: a
  // request belonging to someone else is not this user's standing.
  if (request && request.user_id !== userId) throw new Error(`Malformed access request returned for ${app}`);
  return { status: statusOf(request), roles, request };
}
