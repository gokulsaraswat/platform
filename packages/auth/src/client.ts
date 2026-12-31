import type { SupabaseClient } from '@supabase/supabase-js';
import type { UserRole } from '@gokulsaraswat/config/roles';
import { isValidUserRole } from './roles.js';

/**
 * Reads a user's rows from `user_roles`. Visibility is enforced by RLS on the
 * table, not here. Rows are validated before they are trusted: malformed
 * combinations, unknown apps/roles and rows for a different user (possible
 * when an admin-readable policy returns more than asked) are dropped.
 */
export async function getUserRoles(client: SupabaseClient, userId: string): Promise<UserRole[]> {
  if (typeof userId !== 'string' || !userId || userId.length > 128 || userId !== userId.trim() ||
      [...userId].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f))
    throw new TypeError('userId must be the signed-in user id');
  const { data, error } = await client.from('user_roles').select('user_id, app, role').eq('user_id', userId);
  if (error) throw error;
  const seen = new Set<string>();
  return (Array.isArray(data) ? data : []).filter((row): row is UserRole => {
    if (!isValidUserRole(row) || row.user_id !== userId) return false;
    const key = `${row.app}:${row.role}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
