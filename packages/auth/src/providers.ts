import type { SupabaseClient } from '@supabase/supabase-js';

/** OAuth providers every app offers, in display order. Each must be enabled in Supabase Auth > Providers. */
export const AUTH_PROVIDERS = [
  { id: 'google', label: 'Google' },
  { id: 'github', label: 'GitHub' },
] as const;
// Freeze entries too: the array alone would let a consumer rewrite an id
// and widen the provider allowlist at runtime.
for (const provider of AUTH_PROVIDERS) Object.freeze(provider);
Object.freeze(AUTH_PROVIDERS);

export type AuthProviderId = (typeof AUTH_PROVIDERS)[number]['id'];

export const isAuthProviderId = (value: unknown): value is AuthProviderId =>
  AUTH_PROVIDERS.some((p) => p.id === value);

export interface OAuthOptions {
  /** Absolute URL Supabase returns to with `?code=` (must be in Auth > URL Configuration > Redirect URLs). */
  redirectTo: string;
  /** In a browser supabase-js navigates to the provider unless this is true. Ignored on servers. */
  skipBrowserRedirect?: boolean;
}

export interface OAuthStart {
  provider: AuthProviderId;
  /** Provider authorize URL; redirect here yourself when not in a browser (server actions, desktop apps). */
  url: string;
}

type OAuthResult = { data: { url?: string | null } | null; error: Error | null };

// Browsers resolve *.localhost and the whole 127.0.0.0/8 block to loopback,
// so http dev redirects there are as safe as http://localhost.
// Dead/private host shapes for redirect + authorize URLs: port 0 and
// >63-char DNS labels never connect/resolve; a private https authorize
// host is only believable from a client actually configured for it.
const isDeadHost = (url: URL): boolean =>
  url.port === '0' || (!url.hostname.startsWith('[') &&
    (url.hostname.replace(/\.$/, '').length > 253 ||
      url.hostname.replace(/\.$/, '').split('.').some((label) => label.length > 63)));
const isPrivateHost = (hostname: string): boolean => {
  const host = hostname.replace(/\.$/, '').toLowerCase();
  if (host.startsWith('[')) {
    const v6 = host.slice(1, -1);
    return v6 === '::1' || v6 === '::' || /^f[cd]/.test(v6) || /^fe[89a-f]/.test(v6) || /^fe[c-f]/.test(v6) ||
      v6.startsWith('ff') || v6.startsWith('::ffff:') || v6.startsWith('2002:') || v6.startsWith('2001::') ||
      /^2001:(?:[0-9a-f]{1,2}|1[0-9a-f]{2}):/.test(v6) || v6.startsWith('2001:db8:') ||
      v6.startsWith('64:ff9b:') || v6.startsWith('100::') || v6.startsWith('5f00:');
  }
  if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') ||
      host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.lan') ||
      host.endsWith('.home.arpa') || host.endsWith('.home') || host.endsWith('.corp') ||
      host.endsWith('.intranet')) return true;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19));
};

const isLoopback = (hostname: string): boolean => {
  const host = hostname.replace(/\.$/, ''); // localhost. is still loopback
  return host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || /^127\.\d+\.\d+\.\d+$/.test(host);
};

/**
 * Fail closed before Supabase is called: the provider must be allowlisted and
 * `redirectTo` an absolute https URL (http only for loopback dev). Supabase's
 * redirect allowlist is the real enforcement; this stops a caller passing
 * user-controlled `javascript:`/relative/protocol-relative values through.
 */
// Error echo is capped/control-stripped and null-prototype safe (a
// megabyte or String()-throwing provider value must not flood/crash).
const echo = (v: unknown): string =>
  [...(typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' ? String(v) : typeof v).slice(0, 128)]
    // eslint-disable-next-line no-control-regex
    .map((ch) => (/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(ch) ? ' ' : ch)).slice(0, 64).join('');

function assertRedirectTo(options: OAuthOptions): void {
  // The URL parser silently strips tabs/newlines and treats backslashes as
  // slashes, so the string Supabase receives could differ from the one
  // validated here. Reject those shapes outright (same rule as config hrefs).
  if (typeof options?.redirectTo !== 'string' || options.redirectTo.length > 2048 || /[\s\\]/.test(options.redirectTo) ||
      [...options.redirectTo].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f))
    throw new TypeError('redirectTo must be an absolute URL without whitespace or backslashes');
  let url: URL;
  try {
    url = new URL(options.redirectTo);
  } catch {
    throw new TypeError('redirectTo must be an absolute URL');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback(url.hostname)))
    throw new TypeError('redirectTo must be an https URL (http only for localhost)');
  if (url.username || url.password) throw new TypeError('redirectTo must not contain credentials');
  if (isDeadHost(url)) throw new TypeError('redirectTo host cannot resolve or connect');
  // A pre-seeded ?code=/?error= would sit beside the real callback params;
  // many callback parsers read the first value, so the preset would win.
  if (['code', 'error', 'error_code', 'error_description', 'state', 'sb_flow_id', 'access_token', 'refresh_token', 'id_token', 'provider_token', 'provider_refresh_token', 'expires_in', 'expires_at', 'token_type'].some((k) => url.searchParams.has(k)))
    throw new TypeError('redirectTo must not contain code/error parameters');
  // A fragment swallows the ?code= Supabase appends, breaking the
  // callback. A bare trailing '#' has url.hash === '' yet still starts
  // the fragment the code lands in, so check the raw string.
  if (url.hash || options.redirectTo.includes('#')) throw new TypeError('redirectTo must not contain a fragment');
  if (options.skipBrowserRedirect !== undefined && typeof options.skipBrowserRedirect !== 'boolean')
    throw new TypeError('skipBrowserRedirect must be a boolean');
}

function assertOAuthArgs(provider: AuthProviderId, options: OAuthOptions): void {
  if (!isAuthProviderId(provider)) throw new TypeError(`Unknown auth provider: ${echo(provider)}`);
  assertRedirectTo(options);
}

/** Only the two contract options reach Supabase: a caller object built from
 *  user input must not smuggle queryParams/scopes into the authorize URL. */
const oauthOptions = (options: OAuthOptions): OAuthOptions =>
  options.skipBrowserRedirect === undefined
    ? { redirectTo: options.redirectTo }
    : { redirectTo: options.redirectTo, skipBrowserRedirect: options.skipBrowserRedirect };

function started(client: SupabaseClient, provider: AuthProviderId, options: OAuthOptions, result: OAuthResult): OAuthStart {
  if (result.error) throw result.error;
  if (!result.data?.url || typeof result.data.url !== 'string' || result.data.url.length > 4096 ||
      /[\s\\]/.test(result.data.url) ||
      [...result.data.url].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f))
    // The URL parser strips tabs/newlines and treats backslashes as slashes,
    // so 'https:\\evil.example' would parse https yet be handed back verbatim
    // for the consumer to navigate to; reject those shapes like redirectTo.
    throw new Error(`Supabase returned no authorize URL for ${provider}`);
  // Consumers redirect to this URL verbatim; never hand back a
  // javascript:/data:/credentialed value from a malformed response.
  let url: URL;
  try {
    url = new URL(result.data.url);
  } catch {
    throw new Error(`Supabase returned a malformed authorize URL for ${provider}`);
  }
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback(url.hostname) && (client as unknown as { authUrl?: unknown } | null)?.authUrl !== undefined)) || url.username || url.password || isDeadHost(url) ||
      // A private/intranet https authorize host likewise only from a
      // client configured for it (authUrl present); a wrapped/foreign
      // response must not send sign-in to a LAN service.
      (isPrivateHost(url.hostname) && (client as unknown as { authUrl?: unknown } | null)?.authUrl === undefined)) // http loopback authorize only from a loopback-configured client, never a wrapped/foreign response
    throw new Error(`Supabase returned a malformed authorize URL for ${provider}`);
  // The authorize URL is navigated to verbatim: a malformed/compromised
  // response must not send the user to a different provider flow or a
  // different post-login redirect than the one validated above. Supabase
  // always echoes provider + redirect_to on its /authorize endpoint
  // (sign-in: /auth/v1/authorize, linking: .../identities/authorize).
  // Duplicated params are rejected too: get() reads the first value, the
  // server may read the last, so a second provider/redirect_to could win.
  // The endpoint shape alone is not enough: https://evil.example/auth/v1/
  // authorize echoes the same params and would phish the sign-in. A real
  // supabase-js client carries its own authUrl (protected in the types,
  // a plain runtime field); when present the URL must be that origin and
  // exactly that endpoint. Wrapped/mock clients without it fall back to
  // the endpoint-shape check.
  const authUrl = (client as unknown as { authUrl?: unknown } | null)?.authUrl;
  let endpointOk = url.pathname.endsWith('/auth/v1/authorize') ||
    url.pathname.endsWith('/auth/v1/user/identities/authorize');
  if (authUrl !== undefined) {
    try {
      const base = new URL(String(authUrl));
      const path = base.pathname.replace(/\/$/, '');
      endpointOk = url.origin === base.origin &&
        (url.pathname === `${path}/authorize` || url.pathname === `${path}/user/identities/authorize`);
    } catch {
      endpointOk = false;
    }
  }
  // Only the params supabase-js itself adds for the two contract options
  // may ride along: this package never sends scopes/queryParams, so a
  // returned `scopes=`/`query_params=` would silently widen the grant the
  // user is asked to approve. PKCE adds code_challenge(+_method), and
  // skipBrowserRedirect adds skip_http_redirect=true.
  const allowedParams = new Set(['provider', 'redirect_to', 'code_challenge', 'code_challenge_method', 'skip_http_redirect']);
  const paramKeys = [...url.searchParams.keys()];
  // With experimental.appendPkceFlowIdToRedirects, supabase-js appends
  // sb_flow_id=<32 hex> to the echoed redirect_to; that exact suffix is
  // the one legitimate difference from the validated redirectTo.
  const echoed = url.searchParams.get('redirect_to') ?? '';
  const flowSuffix = /([?&])sb_flow_id=[0-9a-f]{32}$/.exec(echoed);
  const redirectOk = echoed === options.redirectTo ||
    (flowSuffix !== null && echoed.slice(0, flowSuffix.index) === options.redirectTo);
  if (!endpointOk ||
      paramKeys.some((k) => !allowedParams.has(k)) ||
      new Set(paramKeys).size !== paramKeys.length ||
      url.searchParams.get('provider') !== provider ||
      !redirectOk ||
      url.hash !== '' || // a fragment on the authorize URL is never supabase-js output
      (url.searchParams.has('code_challenge') &&
        !/^[A-Za-z0-9\-._~]{43,128}$/.test(url.searchParams.get('code_challenge') ?? '')) ||
      // A challenge with no method defaults to 'plain' in OAuth (verifier
      // exposure); supabase-js always sends s256 alongside it.
      (url.searchParams.has('code_challenge') && url.searchParams.get('code_challenge_method') !== 's256') ||
      (url.searchParams.has('code_challenge_method') && !url.searchParams.has('code_challenge')) ||
      (url.searchParams.has('skip_http_redirect') &&
        !(options.skipBrowserRedirect === true && url.searchParams.get('skip_http_redirect') === 'true')))
    throw new Error(`Supabase returned a malformed authorize URL for ${provider}`);
  return { provider, url: result.data.url };
}

/** Starts sign-in with an OAuth provider. A verified email that matches an existing account joins that account automatically. */
export async function signInWithProvider(client: SupabaseClient, provider: AuthProviderId, options: OAuthOptions): Promise<OAuthStart> {
  assertOAuthArgs(provider, options);
  return started(client, provider, options, await client.auth.signInWithOAuth({ provider, options: oauthOptions(options) }));
}

/** Links another provider to the signed-in user (needs "Allow manual linking" in Supabase Auth). Returns through `redirectTo` like sign-in. */
export async function linkProvider(client: SupabaseClient, provider: AuthProviderId, options: OAuthOptions): Promise<OAuthStart> {
  assertOAuthArgs(provider, options);
  return started(client, provider, options, await client.auth.linkIdentity({ provider, options: oauthOptions(options) }));
}

/** Ft: ONE login SSO everywhere — same Google/GitHub account links all
 * apps (email link joins the same account); anyone can sign in,
 * guest/local work stays available. Copy is
 * shared so every sign-in surface says the same thing, no Admin words. */
export const ssoCopy = Object.freeze({
  title: 'One login everywhere ✦',
  subtitle: 'Anyone can sign in — same Google, GitHub or email account links all your apps.',
  email: 'Continue with email',
  linked: 'One account, linked everywhere ✦',
  guest: 'Guest mode works too; sign in to keep your work everywhere.',
});
export const ssoPreferenceKeys = Object.freeze({
  notifications: 'notifications', colour: 'colour', language: 'lang',
  font: 'font', cursor: 'cursor', motion: 'motion', offlineMessage: 'offline_msg',
});

export interface EmailLinkOptions {
  /** Absolute URL the email link returns to with `?code=` (same allowlist rule as OAuth redirectTo). */
  redirectTo: string;
  /** Default true: anyone with an email can join (Ft). False = existing accounts only. */
  shouldCreateUser?: boolean;
}

/** Round 33: email magic link — admin/portfolio/mobilize each
 * hand-rolled signInWithOtp while platform only offered OAuth,
 * so the email path skipped the shared redirect validation.
 * Same fail-closed rules: plausible address only (no spaces,
 * recipient separators, encoded @/separators, bidi/control —
 * the identity/access email rule), https redirect (loopback
 * http dev), only contract options reach Supabase. Returns the
 * trimmed address the link was sent to. */
export async function signInWithEmailLink(
  client: SupabaseClient, email: string, options: EmailLinkOptions,
): Promise<{ email: string }> {
  const address = typeof email === 'string' ? email.trim() : '';
  const at = address.lastIndexOf('@');
  const local = at > 0 ? address.slice(0, at) : '';
  const domain = at > 0 ? address.slice(at + 1) : '';
  const labels = domain.split('.');
  if (address.length > 254 || at <= 0 || address.indexOf('@') !== at ||
      local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..') ||
      labels.length < 2 || labels.some((l) => !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(l) || l.length > 63) ||
      !/^[a-z]{2,}$/i.test(labels[labels.length - 1]) ||
      // eslint-disable-next-line no-control-regex
      /[\s<>()[\]\\,;:"]|[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]|%(?:40|2c|3b|26)/i.test(address))
    throw new TypeError('email must be a valid email address');
  assertRedirectTo(options as OAuthOptions);
  if (options.shouldCreateUser !== undefined && typeof options.shouldCreateUser !== 'boolean')
    throw new TypeError('shouldCreateUser must be a boolean');
  const signInWithOtp = (client as { auth?: { signInWithOtp?: unknown } } | null)?.auth?.signInWithOtp;
  if (typeof signInWithOtp !== 'function')
    throw new TypeError('client does not support email sign-in');
  const { error } = await (signInWithOtp as (args: unknown) => Promise<{ error: Error | null }>).call(
    client.auth, {
      email: address,
      options: {
        emailRedirectTo: options.redirectTo,
        shouldCreateUser: options.shouldCreateUser ?? true,
      },
    });
  if (error) throw error;
  return { email: address };
}
