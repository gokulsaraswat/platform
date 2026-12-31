import { z } from 'zod';
import { appIds } from './apps.js';

/** bundled: shipped inside the hub/native app; remote: same-domain path; external: another origin. */
export const tileModes = Object.freeze(['bundled', 'remote', 'external'] as const);

// Loopback/private/link-local hosts are never public content URLs: a stored
// https://127.0.0.1/… (or *.localhost, which browsers resolve to loopback)
// would make visitors'/servers' fetches probe internal services. The URL
// parser normalises integer/octal IPv4 forms to dotted quads first.
const isPrivateHost = (hostname: string): boolean => {
  const host = hostname.replace(/\.$/, '');
  if (host.startsWith('[')) {
    // Public IPv6 content URLs are real (Footer already links them);
    // hextet-parse so special-use ranges cannot hide behind normalised
    // forms: loopback/ULA/link+site-local/multicast/v4-mapped/6to4/
    // 2001::/23/NAT64/discard/documentation/SRv6 are never public.
    const halves = host.slice(1, -1).split('::');
    const head = halves[0] ? halves[0].split(':') : [];
    const tail = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
    const fill = Array.from({ length: Math.max(0, 8 - head.length - tail.length) }, () => '0');
    const g = [...head, ...(halves.length > 1 ? fill : []), ...tail].map((h) => parseInt(h, 16) || 0);
    if (g.length !== 8) return true;
    return g.every((x) => x === 0) || (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) ||
      (g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0 || (g[0] & 0xfe00) === 0xfc00 ||
      (g[0] & 0xff00) === 0xff00 || (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) ||
      g[0] === 0x2002 || (g[0] === 0x2001 && g[1] < 0x0200) || (g[0] === 0x2001 && g[1] === 0x0db8) ||
      (g[0] === 0x0064 && g[1] === 0xff9b) || (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) ||
      g[0] === 0x5f00;
  }
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host === 'internal' || host.endsWith('.internal') || host.endsWith('.home.arpa') || host.endsWith('.lan') || host.endsWith('.home') || host.endsWith('.corp') || host.endsWith('.intranet') ||
    host.endsWith('.invalid') || host.endsWith('.test') || host.endsWith('.example') || host.endsWith('.onion') || host.endsWith('.alt')) return true;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    // TEST-NET documentation ranges are non-routable, never public content.
    (a === 192 && b === 0 && Number(m[3]) === 2) || (a === 198 && b === 51 && Number(m[3]) === 100) ||
    (a === 203 && b === 0 && Number(m[3]) === 113);
};

const isHttpsUrl = (value: string): boolean => {
  if (/[\s\\]/.test(value) || [...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f)) return false;
  try {
    const url = new URL(value);
    // DNS labels cap at 63 chars (253 total): a 64-char label parses as a
    // URL but can never resolve, so the stored link is dead on arrival.
    // Port 0 is likewise unconnectable.
    // Total name caps at 253 chars (63/label alone let a 254-char dead
    // host through); a bracketed public IPv6 literal has no DNS labels.
    const host = url.hostname.replace(/\.$/, '');
    return url.protocol === 'https:' && url.port !== '0' &&
      (host.startsWith('[') || (host.length <= 253 &&
        host.split('.').every((label) => label.length <= 63) &&
        /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host))) &&
      !url.username && !url.password && !isPrivateHost(url.hostname);
  } catch {
    return false;
  }
};

// A same-origin path only: '//evil.example' and '/\\evil.example' are
// protocol-relative URLs in browsers, not paths, and must never validate
// as bundled/remote tiles (the hub would navigate off-origin).
const isLocalPath = (value: string): boolean =>
  // '/' alone is the app root; '/?…' or '/#…' is a fragment/query on the hub
  // itself, so the tile would navigate nowhere.
  (value === '/' || (value.startsWith('/') && !value.startsWith('//') && !'/?#'.includes(value[1] ?? ''))) &&
  !/[\s\\]/.test(value) &&
  ![...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f) &&
  // Dot segments (raw or %-encoded) would navigate to a sibling app path
  // once the browser/server resolves them, not the tile that was validated.
  // Strip query/fragment first: '/app/%2e%2e?x' is still a dot segment
  // (the browser resolves it to '/?x'), and '..;' path params are stripped
  // to '..' by some servers.
  !value.split(/[?#]/)[0].split('/').some((seg) => /^(\.|%2e){1,2}((;|%3b).*)?$/i.test(seg)) &&
  // Encoded separators/controls (/%2f%2fevil.example, /%5cevil) are
  // decoded back to / \ by many servers/proxies, re-opening the
  // protocol-relative escape the raw checks above close. Path portion
  // only: '?next=%2fhome' is a query value the hub accepts, not a
  // navigation escape. %c0/%c1 are overlong UTF-8 (never valid, some
  // servers decode %c0%af to /).
  !/%(2f|5c|0[0-9a-f]|1[0-9a-f]|7f|c0|c1)/i.test(value.split(/[?#]/)[0]) &&
  // Double/triple-encoded (%252f, %25252f) decodes layer by layer to /
  // on multi-decoding servers/proxies: same escape, deeper.
  !/%(?:25)+(2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f|c0|c1)/i.test(value.split(/[?#]/)[0]);

// Tile names render as launcher labels: bidi overrides/controls would
// spoof the label ("Safe\u202Egnp") in every hub that shows the tile.
// eslint-disable-next-line no-control-regex
const noBidi = (v: string): boolean => !/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(v);
// A name of only zero-width characters passes trim/min-length yet renders
// as an invisible launcher label.
const hasVisible = (v: string): boolean => v.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').trim() !== '';

const tileSchema = z
  .strictObject({
    id: z.enum(appIds),
    name: z.string().trim().min(1).max(80).refine(noBidi, 'must not contain control or bidi-override characters')
      .refine(hasVisible, 'must contain visible characters'),
    href: z.string().min(1).max(2048),
    mode: z.enum(tileModes),
    enabled: z.boolean(),
  })
  .refine((t) => (t.mode === 'external' ? isHttpsUrl(t.href) : isLocalPath(t.href)), {
    message: 'external tiles need an https:// URL; bundled and remote tiles need a same-origin path starting with /',
    path: ['href'],
  });

/** Shape of the hub's config.json (published by admin to Supabase Storage). At least one tile: an empty list would blank the hub. */
export const hubConfigSchema = z
  .strictObject({
    version: z.literal(1),
    apps: z.array(tileSchema).min(1).max(appIds.length),
  })
  .refine((c) => new Set(c.apps.map((a) => a.id)).size === c.apps.length, {
    message: 'app ids must be unique',
    path: ['apps'],
  })
  // All-disabled blanks the hub exactly like an empty list would.
  .refine((c) => c.apps.some((a) => a.enabled), {
    message: 'at least one tile must be enabled',
    path: ['apps'],
  });

export type HubConfig = z.infer<typeof hubConfigSchema>;
export type HubTile = HubConfig['apps'][number];

/** Validates fetched or cached config.json. Throws a ZodError on invalid input. */
export const parseHubConfig = (input: unknown): HubConfig => hubConfigSchema.parse(input);
