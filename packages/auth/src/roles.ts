// Light subpaths only: the config root pulls zod + portfolio schemas into
// every consumer bundle that checks a role.
import { appIds, type AppId } from '@gokulsaraswat/config/apps';
import { roles, ALL_APPS, type Role, type UserRole } from '@gokulsaraswat/config/roles';

// Unknown role strings (stale/foreign DB rows) rank below member, never above admin.
const rank = (role: Role): number => {
  const i = roles.indexOf(role);
  return i === -1 ? 0 : roles.length - i;
};

/**
 * A row only counts in the shape the contract allows: super_admin is global
 * (`app: '*'`) only, admin/member are per app only. Malformed combinations
 * (per-app super_admin, global admin) and unknown apps/roles grant nothing —
 * fail closed on stale or foreign rows instead of guessing their intent.
 */
export const isValidUserRole = (row: unknown): row is UserRole => {
  if (!row || typeof row !== 'object') return false;
  const { user_id, app, role } = row as Record<string, unknown>;
  if (typeof user_id !== 'string' || !user_id || user_id.length > 128 || user_id !== user_id.trim() ||
      [...user_id].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f)) return false;
  if (app === ALL_APPS) return role === 'super_admin';
  return (appIds as readonly string[]).includes(app as string) && (role === 'admin' || role === 'member');
};

export const isSuperAdmin = (rows: readonly UserRole[]): boolean =>
  Array.isArray(rows) && rows.some((r) => isValidUserRole(r) && r.app === ALL_APPS && r.role === 'super_admin');

/** True if the user holds `min` or a higher role in `app`. A global super_admin passes every check. Unknown `min`/`app` values pass nothing. */
export const hasRole = (rows: readonly UserRole[], app: AppId, min: Role): boolean => {
  if (!(appIds as readonly string[]).includes(app) || rank(min) === 0) return false;
  return isSuperAdmin(rows) || (Array.isArray(rows) && rows.some((r) => isValidUserRole(r) && r.app === app && rank(r.role) >= rank(min)));
};
