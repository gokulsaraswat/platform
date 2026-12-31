import { z } from 'zod';

/** Shapes of the portfolio data contract (docs/CONTRACTS.md "Portfolio data", P1-P7). Draft v1: nothing is applied yet. */

export const portfolioStatuses = Object.freeze(['draft', 'review', 'published'] as const);
export const bodyFormats = Object.freeze(['md', 'mdx'] as const);
export const postTypes = Object.freeze(['article', 'youtube', 'spotify', 'tweet'] as const);
export const ideaStatuses = Object.freeze(['idea', 'drafting', 'review', 'published'] as const);
export const priorities = Object.freeze(['low', 'medium', 'high'] as const);
export const commentStatuses = Object.freeze(['pending', 'approved', 'rejected'] as const);
export const commentEntityTypes = Object.freeze(['post', 'project', 'course', 'snippet'] as const);
export const chapterTypes = Object.freeze(['content', 'hld', 'lld', 'api-design', 'code'] as const);
export const demoTypes = Object.freeze(['image', 'link', 'output'] as const);
export const diagramTypes = Object.freeze(['hld', 'lld', 'dfd', 'sequence', 'erd', 'other'] as const);
export const footerGroups = Object.freeze(['work', 'writing', 'about', 'elsewhere'] as const);
export const commentModerationModes = Object.freeze(['pending', 'auto'] as const);
export const themeDefaults = Object.freeze(['system', 'light', 'dark'] as const);

// Parseable https URL with a real host; no credentials, whitespace or
// backslashes (browsers normalise those into a different URL than validated).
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

const httpsUrl = z.string().max(2048).refine((value) => {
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
}, 'must be an https:// URL');

// Same-origin path (never protocol-relative '//host' or '/\\host'), an
// https URL, or a mailto with an actual address.
const safeHref = z
  .string()
  // https URLs are capped in httpsUrl; local paths and mailto hrefs were not,
  // so a megabyte stored href validated and shipped to every visitor.
  .max(2048)
  .refine(
    (value) =>
      !/[\s\\]/.test(value) &&
      ![...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f) &&
      // Query/fragment do not neutralise a dot segment ('/app/..?x'
      // resolves to '/?x'); '..;' params are stripped by some servers.
      !(value.startsWith('/') && value.split(/[?#]/)[0].split('/').some((seg) => /^(\.|%2e){1,2}((;|%3b).*)?$/i.test(seg))) &&
      // Encoded separators/controls in a local path decode back to / \
      // on many servers (/%2f%2fevil.example); https paths may keep them.
      // Path portion only ('?next=%2fhome' is a query value); %c0/%c1
      // are overlong UTF-8 some servers decode to / and \.
      !(value.startsWith('/') && /%(2f|5c|0[0-9a-f]|1[0-9a-f]|7f|c0|c1|(?:25)+(2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f|c0|c1))/i.test(value.split(/[?#]/)[0])) &&
      // Encoded separators in the mailto address (%2c = comma, %40 = @) decode in
      // mail clients to extra recipients/headers, like the raw forms the
      // address regex excludes. Subject/body values may keep %2c commas.
      !(/^mailto:/i.test(value) && /%(?:25)*(2c|3b|26|3f|23|2f|5c|40)/i.test(value.split('?')[0])) &&
      ((value.startsWith('/') && !value.startsWith('//') && (value === '/' || !'/?#'.includes(value[1] ?? ''))) ||
        httpsUrl.safeParse(value).success ||
        // mailto may carry subject/body only: ?cc=/?bcc= (or %-encoded
        // CRLF) in a stored footer/hero href would silently add
        // recipients/headers to mail a visitor sends from their client.
        /^mailto:[^@?\s<>,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+@[^@?\s<>,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+(\?(subject|body)=[^&\s]*(&(subject|body)=[^&\s]*)?)?$/i.test(value) &&
        !/%0[da]/i.test(value) && mailtoParamsUnique(value) && mailtoAddressOk(value)),
    'a same-origin path, an https:// URL or mailto:address',
  );
// One subject and one body, in any order: the old adjacent-only regex let
// ?subject=a&body=b&subject=c through, and mail clients pick first/last
// unpredictably.
// Address shape beyond separators: a@localhost / a@example..com /
// .a..b@example.com parse as mailto hrefs but can never deliver, and a
// stored footer/hero link to them is dead on arrival.
const mailtoAddressOk = (value: string): boolean => {
  const address = value.slice('mailto:'.length).split('?')[0];
  const at = address.lastIndexOf('@');
  if (at < 1) return false;
  const local = address.slice(0, at);
  const domain = address.slice(at + 1).replace(/\.$/, '').toLowerCase();
  return !local.startsWith('.') && !local.endsWith('.') && !local.includes('..') &&
    domain.length <= 253 && domain.includes('.') &&
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) &&
    domain.split('.').every((label) => label.length <= 63) && !isPrivateHost(domain);
};
const mailtoParamsUnique = (value: string): boolean => {
  const query = value.split('?')[1] ?? '';
  const keys = query ? query.split('&').map((kv) => kv.split('=')[0].toLowerCase()) : [];
  return new Set(keys).size === keys.length;
};
const optionalHttpsUrl = z.union([z.literal(''), httpsUrl]);

// Stored display text renders on the public site and in admin screens:
// bidi overrides/controls spoof labels ("Safe\u202Egnp") everywhere they
// show. Code/snippet bodies are exempt (they are source, not labels).
// eslint-disable-next-line no-control-regex
const noBidi = (v: string): boolean => !/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(v);
// Zero-width-only text passes trim/min-length yet renders invisible;
// empty stays allowed for optional fields that default to ''.
const hasVisible = (v: string): boolean =>
  v === '' || v.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').trim() !== '';
const display = <T extends z.ZodString>(schema: T) =>
  schema.refine(noBidi, 'must not contain control or bidi-override characters')
    .refine(hasVisible, 'must contain visible characters');
// Message bodies may carry tabs/newlines, never other controls or bidi overrides.
const displayBody = <T extends z.ZodString>(schema: T) =>
  // eslint-disable-next-line no-control-regex
  schema.refine((v) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(v),
    'must not contain control or bidi-override characters');

/** Lowercase words joined by single hyphens, e.g. `my-first-post`. */
export const slugSchema = z.string().max(200).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and single hyphens');

/** Per-page SEO overrides (`seo jsonb`). Jsonb shapes below are strict: an unknown key is a typo that would otherwise be silently dropped on save. */
export const seoSchema = z.strictObject({
  title: display(z.string().trim().min(1).max(70)).optional(),
  description: display(z.string().trim().min(1).max(200)).optional(),
  og_image: optionalHttpsUrl.optional(),
  // {} (or all-undefined) is not an override; round 12 claimed this
  // rejection but only empty socials actually had it.
}).refine((v) => Object.values(v).some((x) => x !== undefined && x !== ''), 'at least one SEO override');

/** `portfolio_profile.socials`: only non-empty keys are stored. */
export const socialsSchema = z.strictObject({
  github: httpsUrl,
  linkedin: httpsUrl,
  twitter: httpsUrl,
  youtube: httpsUrl,
  spotify: httpsUrl,
  website: httpsUrl,
  codechef: httpsUrl,
  leetcode: httpsUrl,
}).partial().refine((v) => Object.values(v).some((url) => url !== undefined), 'at least one social link'); // {github: undefined} has a key but no link

export const resourceLinkSchema = z.strictObject({ label: display(z.string().trim().min(1).max(120)), url: httpsUrl, description: display(z.string().max(300)).default('') });
export const architectureDiagramSchema = z.strictObject({
  title: display(z.string().trim().min(1).max(120)),
  url: httpsUrl,
  description: display(z.string().max(300)).default(''),
  type: z.enum(diagramTypes),
});
export const contributorSchema = z.strictObject({
  name: display(z.string().trim().min(1).max(120)),
  role: display(z.string().max(120)).default(''),
  avatar: httpsUrl.optional(),
  url: httpsUrl.optional(),
  hidden: z.boolean().optional(),
});
export const snippetTabSchema = z.strictObject({ name: display(z.string().trim().min(1).max(80)), language: z.string().max(40).regex(/^[a-z0-9#+.-]*$/i, 'language id').refine((v) => v === '' || /[a-z0-9]/i.test(v), 'language id').default(''), content: z.string().max(50000) });

export const heroCtaSchema = z.strictObject({
  label: display(z.string().trim().min(1).max(40)),
  href: safeHref,
  variant: z.enum(['primary', 'secondary']),
});

export const sectionsSchema = z.strictObject({
  blog: z.boolean(),
  projects: z.boolean(),
  courses: z.boolean(),
  snippets: z.boolean(),
  comments: z.boolean(),
  contact: z.boolean(),
  chat: z.boolean(),
});

/** One value schema per `portfolio_settings.key`. Unknown keys are rejected by `parsePortfolioSetting`. Optional display settings trim, so a whitespace-only value stores as '' (unset) instead of rendering blank space. */
export const portfolioSettingSchemas = {
  'site.title': display(z.string().trim().min(1).max(120)),
  'site.description': display(z.string().trim().max(300)),
  'site.url': httpsUrl,
  'site.og_image': optionalHttpsUrl,
  'theme.default': z.enum(themeDefaults),
  'hero.greeting': display(z.string().trim().max(120)),
  'hero.ctas': z.array(heroCtaSchema).max(4),
  'hero.open_to_work': z.boolean(),
  sections: sectionsSchema,
  'chat.greeting': display(z.string().trim().max(300)),
  'music.enabled': z.boolean(),
  'comments.moderation': z.enum(commentModerationModes),
  'footer.text': display(z.string().trim().max(300)),
  'footer.copyright_name': display(z.string().trim().max(120)),
  'contact.notify_email': z.union([z.literal(''), z.email().max(160)]),
  // Character shape alone accepted '+' and '1))))'; require a plausible
  // digit count too (7-15, the E.164 maximum) so the stored value can dial.
  'contact.phone': z.union([z.literal(''), z.string().max(32).regex(/^[+(\d][\d\s().-]*$/, 'phone number characters only')
    .refine((v) => { const d = v.replace(/\D/g, '').length; return d >= 7 && d <= 15; }, 'phone number must have 7 to 15 digits')
    // '+(123 456-7890)))' and '1234567....' have the digits but no
    // dialable shape: parentheses balance and it ends in digit/')'.
    .refine((v) => /[\d)]$/.test(v.trim()) &&
      [...v].reduce((depth, ch) => depth + (ch === '(' ? 1 : ch === ')' ? -1 : 0), 0) === 0 &&
      !v.includes(')('), 'phone number shape')]),
} as const;

// Frozen: the key set is the contract — a consumer (or injected code)
// adding a key would make isPortfolioSettingKey bless a private setting.
Object.freeze(portfolioSettingSchemas);

export type PortfolioSettingKey = keyof typeof portfolioSettingSchemas;

/** Settings that must never be returned to the public site (`is_public = false` in the table). */
export const privatePortfolioSettingKeys = Object.freeze(['contact.notify_email', 'contact.phone'] as const satisfies readonly PortfolioSettingKey[]);

export const isPortfolioSettingKey = (key: string): key is PortfolioSettingKey => Object.hasOwn(portfolioSettingSchemas, key);

/** Validates one settings value. Throws on an unknown key or an invalid value. */
export const parsePortfolioSetting = <K extends PortfolioSettingKey>(
  key: K,
  value: unknown,
): z.infer<(typeof portfolioSettingSchemas)[K]> => {
  if (!isPortfolioSettingKey(key))
    // eslint-disable-next-line no-control-regex
    throw new Error(`Unknown portfolio setting: ${[...(typeof key === 'string' ? key : typeof key).slice(0, 128)].map((ch) => (/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(ch) ? ' ' : ch)).slice(0, 64).join('')}`);
  return portfolioSettingSchemas[key].parse(value) as z.infer<(typeof portfolioSettingSchemas)[K]>;
};

export const heroLineSchema = display(z.string().trim().min(1).max(80));
export const chatStarterSchema = display(z.string().trim().min(1).max(120));

export const statSchema = z.strictObject({
  value: z.number().finite().min(-1e9).max(1e9),
  prefix: display(z.string().max(12)).default(''),
  suffix: display(z.string().max(12)).default(''),
  label: display(z.string().trim().min(1).max(80)),
  icon: display(z.string().max(60)).nullable().default(null),
  description: display(z.string().max(300)).nullable().default(null),
});

export const footerLinkSchema = z.strictObject({
  group_name: z.enum(footerGroups),
  label: display(z.string().trim().min(1).max(80)),
  href: safeHref,
  external: z.boolean().default(false),
});

export const trackSchema = z.strictObject({
  title: display(z.string().trim().min(1).max(200)),
  artist: display(z.string().max(200)).default(''),
  audio_url: httpsUrl,
  duration_seconds: z.number().int().positive().max(86400).nullable().default(null),
});

export const skillSchema = z.strictObject({
  name: display(z.string().trim().min(1).max(80)),
  icon_slug: z.string().max(60).regex(/^[a-z0-9]+$/).nullable().default(null),
  is_primary: z.boolean().default(false),
});

/** Comment text limits enforced by `portfolio_submit_comment` (P3); mirrored here for endpoint validation. */
export const commentInputSchema = z.strictObject({
  entity_type: z.enum(commentEntityTypes),
  entity_id: z.uuid(),
  parent_id: z.uuid().nullable().default(null),
  name: display(z.string().trim().min(1).max(80)),
  email: z.union([z.literal(''), z.email().max(160)]).default(''),
  body: displayBody(z.string().trim().min(2).max(4000)),
});

/** Contact form limits enforced by `portfolio_submit_message`. */
export const contactInputSchema = z.strictObject({
  name: display(z.string().trim().min(1).max(120)),
  email: z.email().max(160),
  subject: display(z.string().trim().max(200)).default(''),
  body: displayBody(z.string().trim().min(1).max(5000)),
});

export type PortfolioSeo = z.infer<typeof seoSchema>;
export type PortfolioSocials = z.infer<typeof socialsSchema>;
export type PortfolioSections = z.infer<typeof sectionsSchema>;
export type PortfolioHeroCta = z.infer<typeof heroCtaSchema>;
export type PortfolioStat = z.infer<typeof statSchema>;
export type PortfolioFooterLink = z.infer<typeof footerLinkSchema>;
export type PortfolioTrack = z.infer<typeof trackSchema>;
export type PortfolioCommentInput = z.infer<typeof commentInputSchema>;
export type PortfolioContactInput = z.infer<typeof contactInputSchema>;
