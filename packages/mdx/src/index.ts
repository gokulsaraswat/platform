/**
 * Allowlisted MDX component registry — the single contract for the chain:
 * shared package -> InkForge palette -> MDX document -> Best Portfolio
 * rendering -> Super Admin review -> chatbot context.
 * Renderers MUST only render names in this registry, with string props only;
 * unknown components and expression props are never executed.
 */
export interface MdxPropSpec {
  name: string;
  required?: boolean;
  /** Allowed values, when the prop is an enum. */
  values?: readonly string[];
  description: string;
}
export interface MdxComponentSpec {
  name: string;
  label: string;
  description: string;
  /** Insert snippet used by the editor palette. */
  snippet: string;
  props: readonly MdxPropSpec[];
  children: 'none' | 'markdown' | 'lines';
  /** Portfolio `embeds[]` type this maps to, when it is an embed. */
  embedType?: 'youtube' | 'spotify' | 'tweet' | 'codepen' | 'image';
  /** One-line hint so the chatbot can describe/answer about this block. */
  chatbotHint: string;
}

const p = (name: string, description: string, extra: Partial<MdxPropSpec> = {}): MdxPropSpec => ({ name, description, ...extra });

export const mdxComponents: readonly MdxComponentSpec[] = [
  { name: 'Callout', label: 'Callout', description: 'Note / tip / warning box', snippet: '<Callout type="tip" title="Tip">\nWrite the callout text here.\n</Callout>', props: [p('type', 'Tone', { values: ['note', 'tip', 'important', 'warning', 'caution'] }), p('title', 'Heading')], children: 'markdown', chatbotHint: 'Highlighted note box.' },
  { name: 'YouTube', label: 'YouTube', description: 'Video embed card', snippet: '<YouTube id="dQw4w9WgXcQ" title="Video title" />', props: [p('id', 'YouTube video id', { required: true }), p('title', 'Caption')], children: 'none', embedType: 'youtube', chatbotHint: 'Embedded YouTube video.' },
  { name: 'Spotify', label: 'Spotify', description: 'Track / album / playlist / artist card', snippet: '<Spotify url="https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" title="Track title" />', props: [p('url', 'open.spotify.com URL', { required: true }), p('title', 'Caption')], children: 'none', embedType: 'spotify', chatbotHint: 'Embedded Spotify audio.' },
  { name: 'Tweet', label: 'Tweet / X', description: 'Post embed card', snippet: '<Tweet url="https://x.com/user/status/1234567890" />', props: [p('url', 'x.com status URL', { required: true })], children: 'none', embedType: 'tweet', chatbotHint: 'Embedded X post.' },
  { name: 'CodePen', label: 'CodePen', description: 'Pen embed card', snippet: '<CodePen url="https://codepen.io/user/pen/AbCdEf" title="Pen title" />', props: [p('url', 'codepen.io pen URL', { required: true }), p('title', 'Caption')], children: 'none', embedType: 'codepen', chatbotHint: 'Embedded CodePen demo.' },
  { name: 'Mermaid', label: 'Mermaid', description: 'Diagram source card', snippet: '<Mermaid title="Flow">\ngraph TD\n  A[Start] --> B[Done]\n</Mermaid>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Mermaid diagram; children are diagram source.' },
  { name: 'Image', label: 'Image', description: 'Image with caption', snippet: '<Image src="https://example.com/image.png" alt="Describe the image" caption="Caption" />', props: [p('src', 'https image URL', { required: true }), p('alt', 'Alt text', { required: true }), p('caption', 'Caption')], children: 'none', embedType: 'image', chatbotHint: 'Image with alt text and caption.' },
  { name: 'Table', label: 'Table', description: 'Captioned Markdown table', snippet: '<Table caption="Results">\n\n| Column | Value |\n| --- | --- |\n| Row | 1 |\n\n</Table>', props: [p('caption', 'Caption')], children: 'markdown', chatbotHint: 'Data table; children are a Markdown table.' },
  { name: 'Calendar', label: 'Calendar', description: 'Date / event card', snippet: '<Calendar date="2027-01-15" title="Event title" description="What happens" />', props: [p('date', 'ISO date'), p('title', 'Event title'), p('description', 'Details')], children: 'markdown', chatbotHint: 'Dated event card.' },
  { name: 'Chart', label: 'Chart', description: 'Simple bar chart (Label:value, …)', snippet: '<Chart type="bar" title="Scores" data="Java:80,Spring:90,Kafka:65" />', props: [p('type', 'Chart type', { values: ['bar'] }), p('title', 'Caption'), p('data', 'Label:value pairs', { required: true })], children: 'none', chatbotHint: 'Bar chart; data prop holds Label:value pairs.' },
  { name: 'Quiz', label: 'Quiz', description: 'Question with options + answer', snippet: '<Quiz question="Which keyword creates a thread?" options="run|start|begin" answer="start" />', props: [p('question', 'Question', { required: true }), p('options', 'Pipe-separated options'), p('answer', 'Correct answer')], children: 'none', chatbotHint: 'Quiz question with options and a hidden answer.' },
  { name: 'Calculator', label: 'Calculator', description: 'Interactive calculator card', snippet: '<Calculator title="Calculator" />', props: [p('title', 'Caption')], children: 'none', chatbotHint: 'Interactive calculator widget (no static content).' },
  { name: 'Accordion', label: 'Accordion', description: 'Collapsible section', snippet: '<Accordion title="More detail">\nHidden until opened.\n</Accordion>', props: [p('title', 'Summary heading', { required: true })], children: 'markdown', chatbotHint: 'Collapsible detail section.' },
  { name: 'Steps', label: 'Steps', description: 'Numbered step list, one per line', snippet: '<Steps title="How to">\nFirst step\nSecond step\n</Steps>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Ordered steps, one per line.' },
  { name: 'Badge', label: 'Badge', description: 'Label chip (e.g. difficulty)', snippet: '<Badge label="Intermediate" tone="tip" />', props: [p('label', 'Chip text', { required: true }), p('tone', 'Tone', { values: ['note', 'tip', 'important', 'warning', 'caution'] })], children: 'none', chatbotHint: 'Small label chip.' },
  { name: 'Progress', label: 'Progress', description: 'Progress bar 0-100', snippet: '<Progress label="Course progress" value="40" />', props: [p('label', 'Caption'), p('value', '0-100', { required: true })], children: 'none', chatbotHint: 'Progress bar with a percentage value.' },
  { name: 'Timeline', label: 'Timeline', description: 'Dated milestones, one per line', snippet: '<Timeline title="Journey">\n2024 — Started\n2025 — Shipped v1\n</Timeline>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Timeline milestones, one per line.' },
  { name: 'Tabs', label: 'Tabs', description: 'Tabbed panels, Label :: content per line', snippet: '<Tabs title="Install">\nmacOS :: brew install java\nLinux :: sudo apt install default-jdk\n</Tabs>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Tabbed panels; one Label :: content tab per line.' },
];

// The registry is a security allowlist: freeze it so a consumer (or injected
// code in the same realm) cannot add a component or widen a prop spec at runtime.
for (const spec of mdxComponents) {
  for (const prop of spec.props) {
    if (prop.values) Object.freeze(prop.values);
    Object.freeze(prop);
  }
  Object.freeze(spec.props);
  Object.freeze(spec);
}
Object.freeze(mdxComponents);

export const mdxComponentNames: readonly string[] = Object.freeze(mdxComponents.map((c) => c.name));

/**
 * Legacy Best Portfolio aliases kept for existing DB content. They are NOT
 * part of the 18-name authoring registry: editors must insert the registry
 * equivalent; renderers may keep accepting the alias on read.
 * `registryName: null` means there is no component equivalent (use plain
 * Markdown instead).
 */
export interface MdxLegacyAlias {
  alias: string;
  registryName: string | null;
  note: string;
  /** Chatbot/RAG one-liner when there is no registry component to borrow one from. */
  chatbotHint?: string;
}
export const mdxLegacyAliases: readonly MdxLegacyAlias[] = [
  { alias: 'Code', registryName: null, note: 'Raw-children code card; author plain code as a fenced code block.', chatbotHint: 'Code block; children are source code.' },
  { alias: 'Video', registryName: 'YouTube', note: 'URL-based embed; registry splits YouTube/Spotify/Tweet/CodePen by name.' },
  { alias: 'DataTable', registryName: 'Table', note: 'JSON columns/rows props; registry Table wraps a Markdown table.' },
];
for (const alias of mdxLegacyAliases) Object.freeze(alias);
Object.freeze(mdxLegacyAliases);
/** Chatbot/RAG one-liner for a component (or legacy alias), if known. */
export function getMdxChatbotHint(name: string): string | undefined {
  const direct = mdxComponents.find((c) => c.name === name);
  if (direct) return direct.chatbotHint;
  const alias = mdxLegacyAliases.find((a) => a.alias === name);
  if (alias?.chatbotHint) return alias.chatbotHint;
  return alias?.registryName
    ? mdxComponents.find((c) => c.name === alias.registryName)?.chatbotHint
    : undefined;
}

const byName = new Map(mdxComponents.map((c) => [c.name, c]));
export const getMdxComponent = (name: string): MdxComponentSpec | undefined => byName.get(name);
export const isAllowlistedMdxComponent = (name: string): boolean => byName.has(name);

/** Palette search/order shared by InkForge, portfolio admin and Super Admin
 * so every insert surface finds and orders the same 18 names the same way.
 * Pure helpers: they never mutate the frozen registry or caller arrays. */
export interface MdxPaletteOrderOptions {
  hidden?: readonly string[];
  favourites?: readonly string[];
  recents?: readonly string[];
}
const foldSearch = (value: unknown): string =>
  String(value ?? '').slice(0, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe')
    .replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/þ/g, 'th');
/** Token-AND search over name/label/description/hint/prop names.
 * Exact/prefix name matches rank first; registry order breaks ties.
 * Empty query returns every component (a fresh array). */
export function searchMdxComponents(query: unknown): MdxComponentSpec[] {
  const tokens = foldSearch(query).split(/\s+/).filter(Boolean).slice(0, 8);
  if (!tokens.length) return [...mdxComponents];
  const scored: { spec: MdxComponentSpec; score: number; index: number }[] = [];
  mdxComponents.forEach((spec, index) => {
    const name = foldSearch(spec.name);
    const haystack = foldSearch([spec.name, spec.label, spec.description, spec.chatbotHint,
      ...spec.props.map((prop) => prop.name)].join(' '));
    if (!tokens.every((token) => haystack.includes(token))) return;
    const joined = tokens.join(' ');
    const score = name === joined ? 0 : name.startsWith(joined) ? 1
      : foldSearch(spec.label).startsWith(joined) ? 2 : 3;
    scored.push({ spec, score, index });
  });
  return scored.sort((a, b) => a.score - b.score || a.index - b.index).map((row) => row.spec);
}
/** Visible palette order: favourites (given order), then recents (given
 * order), then the rest in registry order. Hidden/unknown/duplicate
 * names are dropped; non-array options are ignored, never thrown on. */
export function orderMdxComponents(options: MdxPaletteOrderOptions = {}): MdxComponentSpec[] {
  const clean = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.filter((name): name is string =>
      typeof name === 'string' && byName.has(name) && !seen.has(name) && (seen.add(name), true));
  };
  const opts = options && typeof options === 'object' ? options : {};
  const hidden = new Set(clean(opts.hidden));
  const pinned = [...clean(opts.favourites), ...clean(opts.recents)]
    .filter((name, i, all) => !hidden.has(name) && all.indexOf(name) === i);
  const pinnedSet = new Set(pinned);
  return [
    ...pinned.map((name) => byName.get(name) as MdxComponentSpec),
    ...mdxComponents.filter((spec) => !hidden.has(spec.name) && !pinnedSet.has(spec.name)),
  ];
}

/**
 * Validate string props against the registry. Returns human-readable errors.
 * Authoring/import-time check: unknown props and legacy JSON prop shapes
 * (Chart unit/data-array, Quiz explanation, Calendar year/month/events,
 * Timeline items, Callout info/success, Chart line) are errors here even
 * though the Best Portfolio renderer still accepts them on read for
 * existing DB content. Do not gate rendering of stored content on this.
 */
/** Parseable https URL with a real host and no embedded credentials or whitespace. */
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

function isHttpsUrl(value: string): boolean {
  if (value.length > 2048 || /[\s\\]/.test(value) || [...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f)) return false;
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
}

export function validateMdxProps(name: string, props: Record<string, unknown>): string[] {
  const spec = byName.get(name);
  // Error text is shown/logged by editors: cap the echoed name/key so a
  // megabyte or control-laden identifier cannot flood the report.
  // String(Object.create(null)) throws; echo the type for non-primitives.
  const echo = (v: unknown): string =>
    [...(typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' ? String(v) : typeof v).slice(0, 128)]
      // eslint-disable-next-line no-control-regex
      .map((ch) => (/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(ch) ? ' ' : ch)).slice(0, 64).join('');
  if (!spec) return [`<${echo(name)}> is not an allowlisted MDX component`];
  // JS/JSON callers can hand us null or an array; report it, never throw.
  if (!props || typeof props !== 'object' || Array.isArray(props))
    return [`<${name}> props must be an object of string values`];
  const errors: string[] = [];
  const known = new Set(spec.props.map((prop) => prop.name));
  // Cap the report: 5,000 unknown keys must not become 5,000 errors.
  let unknown = 0;
  for (const key of Object.keys(props)) {
    if (!known.has(key)) {
      unknown += 1;
      if (unknown <= 20) errors.push(`<${name}> has unknown prop "${echo(key)}"`);
    }
  }
  if (unknown > 20) errors.push(`<${name}> has ${unknown - 20} more unknown props`);
  for (const prop of spec.props) {
    const value = props[prop.name];
    if (value === undefined || (typeof value === 'string' && value.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').trim() === '')) {
      if (prop.required) errors.push(`<${name}> requires prop "${prop.name}"`);
      continue;
    }
    if (typeof value !== 'string') {
      errors.push(`<${name}> prop "${prop.name}" must be a string`);
      continue;
    }
    // Display props are rendered as headings/captions/chips: cap them so a
    // pasted document cannot become a megabyte title in every renderer.
    // Structured props are capped by their own parsers' maxima (50 chart
    // pairs, 12 quiz options) so a pasted megabyte cannot validate either.
    const cap = prop.name === 'question' || prop.name === 'alt' || prop.name === 'description' ? 500
      : ['title', 'label', 'caption', 'answer'].includes(prop.name) ? 200
      : prop.name === 'data' ? 5000
      : prop.name === 'options' ? 2500 : 0;
    if (cap && value.length > cap)
      errors.push(`<${name}> prop "${prop.name}" must be at most ${cap} characters`);
    // Display text must not carry bidi overrides / controls: a label like
    // "Safe\u202Egnp.exe" renders reversed in every renderer + chatbot.
    // eslint-disable-next-line no-control-regex
    if (cap && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(value))
      errors.push(`<${name}> prop "${prop.name}" must not contain control or bidi-override characters`);
    if (prop.values && !prop.values.includes(value))
      errors.push(`<${name}> prop "${prop.name}" must be one of ${prop.values.join(', ')}`);
    if ((prop.name === 'url' || prop.name === 'src') && !isHttpsUrl(value))
      errors.push(`<${name}> prop "${prop.name}" must be an https URL`);
  }
  const str = (key: string): string => (typeof props[key] === 'string' ? (props[key] as string) : '');
  if (name === 'YouTube' && str('id') && !/^[A-Za-z0-9_-]{6,20}$/.test(str('id')))
    errors.push('<YouTube> prop "id" must be a YouTube video id');
  if (name === 'Progress' && str('value')) {
    const value = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(str('value').trim()) ? Number(str('value')) : NaN; // 1e2 renders via Number() in both renderers
    if (!Number.isFinite(value) || value < 0 || value > 100)
      errors.push('<Progress> prop "value" must be a number from 0 to 100');
  }
  if (name === 'Calendar' && str('date')) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str('date'));
    const real = m && !Number.isNaN(Date.parse(str('date'))) &&
      new Date(`${str('date')}T00:00:00Z`).toISOString().slice(0, 10) === str('date');
    if (!real) errors.push('<Calendar> prop "date" must be a real ISO date (YYYY-MM-DD)');
  }
  // Embed URL shapes are the intersection of what the InkForge preview and the
  // Best Portfolio renderer actually render; anything else would validate here
  // and then silently drop to a placeholder/link-less card in one of them.
  const parsed = (key: string): URL | null => { try { return new URL(str(key)); } catch { return null; } };
  const url = parsed('url');
  if (name === 'Spotify' && str('url') && !(url?.hostname === 'open.spotify.com' && /^\/(intl-[a-z]{2}(-[a-z]{2})?\/)?(embed\/)?(track|album|playlist|episode|show|artist)\/[A-Za-z0-9]{1,64}\/?$/.test(url.pathname)))
    errors.push('<Spotify> prop "url" must be an open.spotify.com track/album/playlist/episode/show/artist URL');
  // www./mobile. hosts: both renderers accept them (InkForge embedFor,
  // portfolio TWITTER_HOSTS) — publish check rejecting them broke parity.
  if (name === 'Tweet' && str('url') && !(['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'].includes(url?.hostname ?? '') && /^\/[\w]{1,15}\/status\/\d{1,25}\/?$/.test(url?.pathname ?? '')))
    errors.push('<Tweet> prop "url" must be an x.com status URL');
  if (name === 'CodePen' && str('url') && !(url?.hostname === 'codepen.io' && /^\/[\w-]{1,64}\/pen\/[\w-]{1,64}\/?$/.test(url.pathname)))
    errors.push('<CodePen> prop "url" must be a codepen.io pen URL');
  if (name === 'Chart' && str('data')) {
    // Same parse as both renderers: split on the LAST colon, so labels may
    // contain colons ("Time 10:30:5") and values may be spaced/signed.
    const pairs = str('data').split(',').map((pair) => {
      const at = pair.lastIndexOf(':');
      return at < 0 ? null : { label: pair.slice(0, at).trim().replace(/^[\u200b-\u200d\u2060\ufeff\u00ad]+$/, ''), value: pair.slice(at + 1).trim() };
    });
    // A several-hundred-digit value parses to Infinity in both renderers
    // (bar widths become NaN); cap magnitude, not just shape.
    const bad = !pairs.length || pairs.length > 50 || pairs.some((pair) => !pair || !pair.label || pair.label.length > 80 ||
      !/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(pair.value) || !Number.isFinite(Number(pair.value)) || Math.abs(Number(pair.value)) > 1e12);
    const labels = pairs.map((pair) => pair?.label);
    if (bad || new Set(labels).size !== labels.length)
      errors.push('<Chart> prop "data" must be unique Label:value pairs, e.g. "Java:80,Spring:90"');
  }
  if (name === 'Quiz' && str('options')) {
    const raw = str('options').split('|').map((option) => option.trim().replace(/^[\u200b-\u200d\u2060\ufeff\u00ad]+$/, ''));
    const options = raw.filter(Boolean);
    // An empty segment renders as a blank, unanswerable option in both renderers.
    if (raw.length !== options.length) errors.push('<Quiz> prop "options" must not contain an empty option');
    else if (options.length > 12) errors.push('<Quiz> prop "options" must list at most twelve options');
    else if (options.length < 2) errors.push('<Quiz> prop "options" must list at least two pipe-separated options');
    else if (options.some((option) => option.length > 200)) errors.push('<Quiz> prop "options" entries must be at most 200 characters');
    else if (new Set(options).size !== options.length) errors.push('<Quiz> prop "options" must not repeat an option');
    else if (str('answer') && !options.includes(str('answer').trim()))
      errors.push('<Quiz> prop "answer" must be one of the pipe-separated options');
  }
  if (name === 'Quiz' && str('answer') && !str('options'))
    errors.push('<Quiz> prop "answer" requires prop "options"');
  return errors;
}

/** GFM table shape: a header row containing a pipe, immediately followed by a
 * separator row with the same cell count. A lone `---` (thematic break /
 * setext heading) or a mismatched separator renders as plain text, not a table. */
function isMarkdownTable(body: string): boolean {
  const cells = (line: string): string[] => {
    // Pipes inside a code span (`a|b`) are cell text in GFM, not
    // separators; mask them before splitting or a valid header row
    // miscounts against its separator row.
    let masked = '';
    for (let i = 0; i < line.length;) {
      if (line[i] !== '`') { masked += line[i++]; continue; }
      let run = 0;
      while (line[i + run] === '`') run++;
      const close = line.indexOf('`'.repeat(run), i + run);
      if (close === -1) { masked += line.slice(i); break; }
      masked += line.slice(i, close + run).replace(/\|/g, '\u0001');
      i = close + run;
    }
    // A pipe after an escaped backslash (\\|) IS a separator; only an
    // odd run of backslashes escapes the pipe itself.
    return masked.trim().replace(/^\||\|$/g, '').split(/(?<!\\)(?:\\\\)*\|/).map((cell) => cell.trim());
  };
  // Fence state machine: up to 3 leading spaces, closing fence at least as
  // long as the opening one, and an unclosed fence makes the rest code.
  // (The old regex missed indented/unclosed/4-backtick fences, and blank
  // lines were filtered out, so a header separated from its separator row
  // by a blank line — plain text in GFM — validated as a table.)
  let fence: { ch: string; len: number } | null = null;
  let prev = '';
  for (const line of body.split('\n')) {
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      const rest = line.slice(m ? m[0].length : 0).trim();
      // A closing fence carries no info string for either fence char:
      // ~~~js inside a tilde fence is code content, not the end.
      if (m && m[1][0] === fence.ch && m[1].length >= fence.len && !rest) fence = null;
      prev = '';
      continue;
    }
    // A backtick fence whose info string contains a backtick is not a
    // fence in CommonMark (```a`b is a paragraph with a code span), so
    // the table after it is real content, not code.
    if (m && !(m[1][0] === '`' && line.slice(m[0].length).includes('`'))) {
      fence = { ch: m[1][0], len: m[1].length }; prev = ''; continue;
    }
    // Four-space/tab indent is an indented code block, not a table row.
    if (/^( {4}|\t)/.test(line)) { prev = ''; continue; }
    if (prev.includes('|')) {
      const sep = cells(line);
      if (sep.length && sep.every((cell) => /^:?-+:?$/.test(cell)) && cells(prev).length === sep.length &&
          cells(prev).some((cell) => cell !== ''))
        return true;
    }
    prev = line;
  }
  return false;
}

/**
 * Full authoring-time check: props plus children shape. Children were
 * previously unvalidatable, so an empty <Steps>/<Callout> (renders an
 * empty card) or body text inside a self-closing component (silently
 * dropped by both renderers) passed every check in the chain.
 * Calendar children are optional detail; every other markdown/lines
 * component needs a body, and `none` components must not carry one.
 */
export function validateMdxComponent(
  name: string,
  props: Record<string, unknown>,
  children = '',
): string[] {
  const errors = validateMdxProps(name, props);
  const spec = byName.get(name);
  if (!spec) return errors;
  const body = typeof children === 'string' ? children.trim().replace(/^[\u200b-\u200d\u2060\ufeff\u00ad]+$/, '') : '';
  // Count caps alone let one 100k-character Steps line through; bound the
  // whole body like snippet content (50k) in the portfolio contract.
  if (typeof children === 'string' && children.length > 50000) errors.push(`<${name}> children must be at most 50000 characters`);
  // Children render as visible text (steps, table cells, callout body):
  // bidi overrides spoof them exactly like display props. Tabs/newlines
  // are structure; other controls and overrides are not.
  // eslint-disable-next-line no-control-regex
  if (typeof children === 'string' && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(children))
    errors.push(`<${name}> children must not contain control or bidi-override characters`);
  if (typeof children !== 'string') errors.push(`<${name}> children must be a string`);
  else if (spec.children === 'none' && body)
    errors.push(`<${name}> takes no children; body text would be dropped by renderers`);
  else if (spec.children !== 'none' && name !== 'Calendar' && !body)
    errors.push(`<${name}> requires ${spec.children === 'lines' ? 'one entry per line' : 'Markdown'} children`);
  else if ((name === 'Steps' || name === 'Timeline') && body.split('\n').filter((l) => l.trim()).length > 100)
    errors.push(`<${name}> children must list at most 100 entries, one per line`);
  else if (name === 'Tabs' && body.split('\n').filter((l) => l.trim()).length > 12)
    errors.push('<Tabs> children must list at most 12 tabs, one Label :: content per line');
  else if ((name === 'Steps' || name === 'Timeline') && body.split('\n').some((l) => l.length > 500))
    errors.push(`<${name}> children entries must be at most 500 characters each`);
  // %%{init}%% can set securityLevel:'loose'/htmlLabels and click can
  // bind javascript:/call handlers — diagram source must not widen the
  // renderer's security config. Plain https click links stay allowed.
  else if (name === 'Mermaid' && (/%%\{\s*(init|initialize|config)\b/i.test(body) ||
      // YAML frontmatter config can set securityLevel/htmlLabels too.
      /^\s*---[ \t]*\r?\n[\s\S]*?^\s*(config|securityLevel|htmlLabels)\s*:/m.test(body) ||
      /^\s*click\s+\S+\s+(call\b|(?:href\s+)?["']?\s*(javascript|data|vbscript):)/im.test(body)))
    errors.push('<Mermaid> children must not contain init directives or script click handlers');
  else if (name === 'Mermaid' && body.split('\n').length > 200)
    errors.push('<Mermaid> children must be at most 200 lines of diagram source');
  else if (name === 'Table' && body && !isMarkdownTable(body))
    errors.push('<Table> children must be a Markdown table (header row + matching separator row)');
  // A Calendar with no date/title/description/body renders an empty card.
  if (name === 'Calendar' && !body && !['date', 'title', 'description'].some((k) => typeof props?.[k] === 'string' && (props[k] as string).trim()))
    errors.push('<Calendar> requires a date, title, description or Markdown children');
  return errors;
}

/** One component usage found in an MDX document (authoring/publish check). */
export interface MdxComponentUsage {
  name: string;
  props: Record<string, string>;
  /** Props written as JSX expressions (`prop={...}`) — never executed. */
  expressionProps: string[];
  duplicateProps: string[];
  children: string;
  selfClosing: boolean;
  closed: boolean;
  /** Character offset of the opening tag in the source. */
  index: number;
}

// Mask fenced code + inline code (same length, newlines kept) so a
// component shown as an example in code is not treated as a real usage.
const maskCode = (source: string): string => {
  const chars = [...source];
  let fence: { ch: string; len: number } | null = null;
  let offset = 0;
  for (const line of source.split('\n')) {
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    const isFenceLine = m && (!fence || (m[1][0] === fence.ch && m[1].length >= fence.len && !line.slice(m[0].length).trim()));
    if (fence || isFenceLine) {
      for (let i = 0; i < line.length; i++) chars[offset + i] = ' ';
      if (isFenceLine) fence = fence ? null : { ch: m[1][0], len: m[1].length };
    }
    offset += line.length + 1;
  }
  return chars.join('').replace(/`[^`\n]*`/g, (span) => ' '.repeat(span.length));
};

/** Find every capitalised JSX component usage in a document, in order.
 * String props only are captured; expression/duplicate props are listed
 * so `validateMdxDocument` can reject them. Never throws on junk input. */
export function extractMdxComponents(source: unknown): MdxComponentUsage[] {
  if (typeof source !== 'string' || !source) return [];
  const text = source.slice(0, 500_000);
  const masked = maskCode(text);
  const usages: MdxComponentUsage[] = [];
  const openRe = /<([A-Z][A-Za-z0-9]*)((?:\s+[A-Za-z][\w-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|\{[^{}]*\}))?)*)\s*(\/?)>/g;
  let match: RegExpExecArray | null;
  while ((match = openRe.exec(masked)) && usages.length < 500) {
    const [, name, attrText, slash] = match;
    const props: Record<string, string> = {};
    const expressionProps: string[] = [];
    const duplicateProps: string[] = [];
    const attrRe = /([A-Za-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}))?/g;
    let attr: RegExpExecArray | null;
    while ((attr = attrRe.exec(attrText))) {
      const [, key, dq, sq, expr] = attr;
      if (key in props || expressionProps.includes(key)) duplicateProps.push(key);
      else if (expr !== undefined || (dq === undefined && sq === undefined)) expressionProps.push(key);
      else props[key] = dq ?? sq ?? '';
    }
    const selfClosing = slash === '/';
    let children = '';
    let closed = selfClosing;
    if (!selfClosing) {
      // Match the closing tag, honouring nested same-name components.
      const tagRe = new RegExp(`<(/?)${name}(?:\\s[^>]*)?(/?)>`, 'g');
      tagRe.lastIndex = openRe.lastIndex;
      let depth = 1;
      let tag: RegExpExecArray | null;
      while ((tag = tagRe.exec(masked))) {
        if (tag[1]) depth -= 1;
        else if (!tag[2]) depth += 1;
        if (depth === 0) {
          children = text.slice(openRe.lastIndex, tag.index);
          closed = true;
          break;
        }
      }
      if (!closed) children = text.slice(openRe.lastIndex);
    }
    usages.push({ name, props, expressionProps, duplicateProps, children, selfClosing, closed, index: match.index });
  }
  return usages;
}

/** Whole-document publish check shared by InkForge, portfolio admin and
 * Super Admin review: every usage must be allowlisted (legacy aliases get
 * a migration hint), string-propped, closed and individually valid.
 * Authoring-time only — do not gate rendering of stored content on it. */
export function validateMdxDocument(source: unknown): string[] {
  if (typeof source !== 'string') return ['MDX document must be a string'];
  if (source.length > 500_000) return ['MDX document must be at most 500000 characters'];
  const errors: string[] = [];
  for (const usage of extractMdxComponents(source)) {
    const legacy = mdxLegacyAliases.find((a) => a.alias === usage.name);
    if (legacy) {
      errors.push(legacy.registryName
        ? `<${usage.name}> is a legacy alias; author <${legacy.registryName}> instead`
        : `<${usage.name}> is a legacy alias; author plain Markdown instead`);
      continue;
    }
    if (!usage.closed) errors.push(`<${usage.name}> is missing its closing </${usage.name}> tag`);
    for (const key of usage.expressionProps)
      errors.push(`<${usage.name}> prop "${key}" must be a string, not an expression`);
    for (const key of usage.duplicateProps)
      errors.push(`<${usage.name}> prop "${key}" is given more than once`);
    errors.push(...validateMdxComponent(usage.name, usage.props, usage.children));
    if (errors.length >= 50) return [...errors.slice(0, 50), '…and more MDX errors'];
  }
  return errors;
}

const readableProps = ['title', 'label', 'caption', 'question', 'options', 'alt', 'description', 'date', 'data', 'value'];
/** Plain text for chatbot/RAG indexing: readable prop text + children are
 * kept; ids, URLs and Quiz answers are dropped so they never leak into
 * answers. Markdown markers are stripped, code text is kept. */
export function mdxToPlainText(source: unknown): string {
  if (typeof source !== 'string') return '';
  let text = source.slice(0, 500_000).replace(/^---\n[\s\S]*?\n---\n?/, '');
  // Replace usages back-to-front so offsets stay valid; nested usages in
  // children are handled by repeating until no capitalised tag remains.
  for (let pass = 0; pass < 10; pass++) {
    const usages = extractMdxComponents(text);
    if (!usages.length) break;
    for (const usage of [...usages].reverse()) {
      const readable = readableProps.map((key) => usage.props[key]).filter(Boolean).join(' — ');
      const hint = getMdxChatbotHint(usage.name);
      const replacement = [readable, usage.children.trim(), !readable && !usage.children.trim() ? hint ?? '' : '']
        .filter(Boolean).join('\n');
      const end = usage.selfClosing || !usage.closed
        ? text.indexOf('>', usage.index) + 1
        : text.indexOf(`</${usage.name}>`, usage.index) + usage.name.length + 3;
      text = text.slice(0, usage.index) + replacement + text.slice(Math.max(end, usage.index));
    }
  }
  return text
    .replace(/```[^\n]*\n?/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface MdxReadingStats { words: number; characters: number; readingMinutes: number; components: number; headings: number; }

/** Reading stats for editor/admin/blog headers: words from plain text (Quiz
 * answers and URLs never counted), 200 wpm, min 1 minute when non-empty. */
export function mdxReadingStats(source: unknown): MdxReadingStats {
  if (typeof source !== 'string' || !source.trim()) return { words: 0, characters: 0, readingMinutes: 0, components: 0, headings: 0 };
  const plain = mdxToPlainText(source);
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const headings = (source.replace(/```[\s\S]*?(?:```|$)/g, '').match(/^\s{0,3}#{1,6}\s+\S/gm) ?? []).length;
  return { words, characters: plain.length, readingMinutes: words ? Math.max(1, Math.ceil(words / 200)) : 0,
    components: extractMdxComponents(source).length, headings };
}

export interface MdxComponentInventoryEntry { name: string; count: number; }

/** Component inventory for editor/export sheets: allowlisted usages only
 * (nested included, fenced/inline-code examples excluded), in registry
 * order so InkForge, platform and portfolio report identical lists.
 * Unknown/legacy names are omitted — validateMdxDocument flags those. */
export function mdxComponentInventory(source: unknown): MdxComponentInventoryEntry[] {
  const counts = new Map<string, number>();
  for (const usage of extractMdxComponents(source))
    if (byName.has(usage.name)) counts.set(usage.name, (counts.get(usage.name) ?? 0) + 1);
  return mdxComponents.filter((c) => counts.has(c.name))
    .map((c) => ({ name: c.name, count: counts.get(c.name) as number }));
}

/** Registry names not used yet — palette "try next" suggestions. */
export function mdxUnusedComponentNames(source: unknown): string[] {
  const used = new Set(mdxComponentInventory(source).map((e) => e.name));
  return mdxComponentNames.filter((name) => !used.has(name));
}

export interface MdxOutlineEntry { level: number; text: string; slug: string; }

/** Heading outline for TOCs/editor sidebars: ATX headings outside fenced
 * code and frontmatter, text cleaned of inline markers, slug deduped
 * GitHub-style (`intro`, `intro-1`). Junk input -> []. Capped at 200. */
export function mdxOutline(source: unknown): MdxOutlineEntry[] {
  if (typeof source !== 'string') return [];
  const body = source.slice(0, 500_000).replace(/^---\n[\s\S]*?\n---\n?/, '');
  const prose = body.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, '');
  const seen = new Map<string, number>();
  const out: MdxOutlineEntry[] = [];
  for (const line of prose.split('\n')) {
    const m = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const text = m[2].replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|__|~~|`)/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!text) continue;
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'section';
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.push({ level: m[1].length, text, slug: n ? `${base}-${n}` : base });
    if (out.length >= 200) break;
  }
  return out;
}

export interface MdxLinkEntry { kind: 'link' | 'image'; label: string; url: string; }

/** Link inventory for editor/export sheets: markdown links and images
 * outside fenced code and frontmatter, deduped by kind+URL keeping the
 * first label, in document order so InkForge, platform and portfolio
 * report identical lists. Junk input -> []. Capped at 200. */
export function mdxLinkInventory(source: unknown): MdxLinkEntry[] {
  if (typeof source !== 'string') return [];
  const body = source.slice(0, 500_000).replace(/^---\n[\s\S]*?\n---\n?/, '');
  const prose = body.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, '');
  const seen = new Set<string>();
  const out: MdxLinkEntry[] = [];
  const re = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(prose)) && out.length < 200) {
    const kind = m[1] ? 'image' : 'link';
    const url = m[3].slice(0, 500);
    const key = `${kind} ${url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind, label: m[2].replace(/\s+/g, ' ').trim().slice(0, 160), url });
  }
  return out;
}

export type MdxBlockKind = 'frontmatter' | 'heading' | 'code' | 'component' | 'task' | 'list' | 'quote' | 'table' | 'media' | 'divider' | 'text';
export interface MdxBlock { kind: MdxBlockKind; text: string; }

/** Notion-style block split shared with InkForge v6.1: frontmatter,
 * fenced code, multi-line MDX components, tables, lists/tasks and
 * quotes stay single blocks; headings are their own block. Junk -> [].
 * Capped at 5000 blocks / 2M chars — mdxBlocksTruncated lets editors
 * refuse Apply instead of silently dropping a huge document's tail. */
export function mdxBlockKind(text: unknown): MdxBlockKind {
  const t = typeof text === 'string' ? text : '';
  if (/^#{1,6}[ \t]/.test(t)) return 'heading';
  if (/^[ \t]*(`{3,}|~{3,})/.test(t)) return 'code';
  if (/^<[A-Z][A-Za-z0-9]*/.test(t)) return 'component';
  if (/^[ \t]*[-*+] \[[ xX]\]/.test(t)) return 'task';
  if (/^[ \t]*[-*+] /.test(t) || /^[ \t]*\d+[.)] /.test(t)) return 'list';
  if (/^>/.test(t)) return 'quote';
  if (/^\|/.test(t) && /\n[ \t]*\|?[ \t:|-]+\|/.test(t)) return 'table';
  if (/^!\[|^<img/i.test(t)) return 'media';
  if (/^(?:-{3,}|\*{3,}|_{3,})[ \t]*$/.test(t.trim())) return 'divider';
  return 'text';
}
const MDX_BLOCK_LIMIT = 5000;
export function mdxBlocks(source: unknown): MdxBlock[] {
  if (typeof source !== 'string') return [];
  const text = source.replace(/\r\n?/g, '\n').slice(0, 2_000_000);
  const out: MdxBlock[] = [];
  let rest = text;
  const fm = text.match(/^---\n[\s\S]*?\n---\n?/);
  if (fm) { out.push({ kind: 'frontmatter', text: fm[0].replace(/\n$/, '') }); rest = text.slice(fm[0].length); }
  let cur: string[] = [], fence: string | null = null, jsxDepth = 0;
  const flush = () => { const t = cur.join('\n').trim(); if (t) out.push({ kind: mdxBlockKind(t), text: t }); cur = []; };
  const jsxDelta = (line: string): number => {
    let delta = 0;
    const re = /<(\/?)([A-Z][A-Za-z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) { if (m[1]) delta--; else if (!m[4]) delta++; }
    return delta;
  };
  for (const line of rest.split('\n')) {
    const f = line.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fence) { cur.push(line); if (f && f[1][0] === fence) { fence = null; flush(); } continue; }
    if (jsxDepth > 0) { cur.push(line); jsxDepth = Math.max(0, jsxDepth + jsxDelta(line)); if (jsxDepth === 0) flush(); continue; }
    if (f) { flush(); fence = f[1][0]; cur.push(line); continue; }
    if (!line.trim()) { flush(); continue; }
    if (/^#{1,6}[ \t]/.test(line) && cur.length) flush();
    cur.push(line);
    jsxDepth = Math.max(0, jsxDelta(line));
    if (jsxDepth === 0 && /^<[A-Z][A-Za-z0-9]*/.test(line.trim()) && /<\/[A-Z][A-Za-z0-9]*>[ \t]*$|\/>[ \t]*$/.test(line.trim())) flush();
    else if (/^#{1,6}[ \t]/.test(line)) flush();
  }
  flush();
  return out.slice(0, MDX_BLOCK_LIMIT);
}
export function mdxBlocksTruncated(source: unknown): boolean {
  if (typeof source !== 'string') return false;
  if (source.length > 2_000_000) return true;
  const blocks = mdxBlocks(source);
  return blocks.length >= MDX_BLOCK_LIMIT && mdxJoinBlocks(blocks).trim() !== source.replace(/\r\n?/g, '\n').trim();
}
export function mdxJoinBlocks(blocks: readonly MdxBlock[] | unknown): string {
  if (!Array.isArray(blocks)) return '\n';
  return blocks.map((b) => (b && typeof (b as MdxBlock).text === 'string' ? (b as MdxBlock).text.trim() : ''))
    .filter(Boolean).join('\n\n') + '\n';
}
export function mdxMoveBlock(blocks: readonly MdxBlock[], from: number, to: number): MdxBlock[] {
  const rows = Array.isArray(blocks) ? blocks.slice() : [];
  if (from < 0 || from >= rows.length || to < 0 || to >= rows.length || from === to) return rows;
  const [item] = rows.splice(from, 1);
  rows.splice(to, 0, item);
  return rows;
}
export function mdxDuplicateBlock(blocks: readonly MdxBlock[], index: number): MdxBlock[] {
  const rows = Array.isArray(blocks) ? blocks.slice() : [];
  if (index < 0 || index >= rows.length) return rows;
  rows.splice(index + 1, 0, { ...rows[index] });
  return rows;
}
export function mdxInsertBlockAfter(blocks: readonly MdxBlock[], index: number, text?: string): MdxBlock[] {
  const rows = Array.isArray(blocks) ? blocks.slice() : [];
  const at = Math.max(-1, Math.min(index, rows.length - 1));
  const value = typeof text === 'string' && text.trim() ? text.trim() : 'New block';
  rows.splice(at + 1, 0, { kind: mdxBlockKind(value), text: value });
  return rows;
}
/** Notion "turn into": rewrap the block's own words, never drop content. */
export function mdxTurnBlock(text: unknown, kind: MdxBlockKind): string {
  const raw = typeof text === 'string' ? text.trim() : '';
  if (!raw) return raw;
  const bare = raw.split('\n').map((l) => l.replace(/^#{1,6}[ \t]+/, '').replace(/^>[ \t]?/, '')
    .replace(/^[ \t]*[-*+] \[[ xX]\][ \t]+/, '').replace(/^[ \t]*[-*+][ \t]+/, '')
    .replace(/^[ \t]*\d+[.)][ \t]+/, ''));
  if (kind === 'text') return bare.join('\n');
  if (kind === 'heading') return '## ' + bare.join(' ').replace(/\s+/g, ' ').trim();
  if (kind === 'quote') return bare.map((l) => '> ' + l).join('\n');
  if (kind === 'task') return bare.filter((l) => l.trim()).map((l) => '- [ ] ' + l.trim()).join('\n');
  if (kind === 'list') return bare.filter((l) => l.trim()).map((l) => '- ' + l.trim()).join('\n');
  if (kind === 'code') {
    if (/^[ \t]*(`{3,}|~{3,})/.test(raw)) return raw;
    let ticks = '```'; while (raw.includes(ticks)) ticks += '`';
    return ticks + '\n' + raw + '\n' + ticks;
  }
  return raw;
}

/** Ft blog/language/colour contract shared by InkForge, GSpace and
 * portfolio admin sync. Languages are authoring codes (hinglish is a
 * writing style, mapped to hi for html lang); colour themes are
 * accent-only ids every app cycles identically. */
export const mdxLanguages = Object.freeze([
  { code: 'en', label: 'English', htmlLang: 'en', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी', htmlLang: 'hi', dir: 'ltr' },
  { code: 'hinglish', label: 'Hinglish', htmlLang: 'hi', dir: 'ltr' },
  { code: 'es', label: 'Español', htmlLang: 'es', dir: 'ltr' },
  { code: 'fr', label: 'Français', htmlLang: 'fr', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', htmlLang: 'de', dir: 'ltr' },
  { code: 'ja', label: '日本語', htmlLang: 'ja', dir: 'ltr' },
  { code: 'ar', label: 'العربية', htmlLang: 'ar', dir: 'rtl' },
].map((l) => Object.freeze(l)));
/** Round 32: one language lookup for every app — `htmlLang`/`dir` ride
 * the entry so InkForge/GSpace/portfolio stop re-deriving hinglish->hi
 * and ar->rtl locally (and drifting). Unknown code -> English entry. */
export const getMdxLanguage = (code: unknown) =>
  mdxLanguages.find((l) => l.code === code) ?? mdxLanguages[0];
/** Round 33: cycle helper for the language toggle every app
 * hand-rolled. `codes` restricts to an app's subset in its own
 * order (GSpace en/hi/hinglish); junk/empty subset -> all 8.
 * Unknown current -> first entry (InkForge findIndex parity). */
export function nextMdxLanguage(code: unknown, codes?: unknown) {
  const subset = Array.isArray(codes)
    ? [...new Set(codes)].map((c) => mdxLanguages.find((l) => l.code === c)).filter(Boolean)
    : [];
  const list = subset.length ? subset : [...mdxLanguages];
  const i = list.findIndex((l) => l!.code === code);
  return list[(i + 1) % list.length]!;
}
export const mdxColourThemes = Object.freeze([
  ['mint', 'Mint', '#34d399'], ['ocean', 'Ocean', '#38bdf8'], ['violet', 'Violet', '#a78bfa'], ['rose', 'Rose', '#fb7185'],
  ['amber', 'Amber', '#fbbf24'], ['lime', 'Lime', '#a3e635'], ['teal', 'Teal', '#2dd4bf'], ['indigo', 'Indigo', '#818cf8'],
  ['peach', 'Peach', '#fdba74'], ['sky', 'Sky', '#7dd3fc'], ['grape', 'Grape', '#e879f9'], ['mono', 'Mono', '#e5e7eb'],
].map(([id, label, accent]) => Object.freeze({ id, label, accent })));
/** Round 33: label rides the theme (InkForge carried it locally,
 * platform dropped it) + lookup/cycle so toggle buttons stop
 * re-deriving find/indexOf. Unknown id -> mint (first). */
export const getMdxColourTheme = (id: unknown) =>
  mdxColourThemes.find((t) => t.id === id) ?? mdxColourThemes[0];
export const nextMdxColourTheme = (id: unknown) =>
  mdxColourThemes[(mdxColourThemes.findIndex((t) => t.id === id) + 1) % mdxColourThemes.length];
export interface MdxBlogInput { title?: unknown; lang?: unknown; date?: unknown; tags?: unknown; draft?: unknown; slug?: unknown; }
export function mdxBlogFrontmatter(input: MdxBlogInput = {}): { frontmatter: Record<string, unknown>; markdown: string } {
  // Junk-safe like every other helper: null/array/primitive input from a
  // sync payload must yield a draft, never throw (round 32).
  const src: MdxBlogInput = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  // Control/bidi/backslash stripped: a trailing backslash escaped the
  // closing YAML quote, bidi overrides spoof the stored title.
  const clean = (v: string): string =>
    // eslint-disable-next-line no-control-regex
    v.replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\\"]/g, ' ').replace(/\s+/g, ' ').trim();
  const title = clean(typeof src.title === 'string' ? src.title : '').slice(0, 300).trim() || 'Untitled post';
  const lang = getMdxLanguage(src.lang).code;
  // Real calendar dates only: 2026-02-30 passed the shape check and
  // Date.parse rolls it to Mar 2 downstream (same rule as auth stamps).
  const dateOk = (v: unknown): v is string => {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    const [y, mo, d] = v.split('-').map(Number);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  };
  const date = dateOk(src.date) ? src.date : new Date().toISOString().slice(0, 10);
  const seenTags = new Set<string>();
  const tags = (Array.isArray(src.tags) ? src.tags : typeof src.tags === 'string' ? src.tags.split(',') : [])
    .map((t) => clean(String(t)).slice(0, 64).trim())
    .filter((t) => t && !seenTags.has(t.toLowerCase()) && (seenTags.add(t.toLowerCase()), true))
    .slice(0, 20);
  const slugBase = typeof src.slug === 'string' && src.slug ? src.slug : title;
  const slug = slugBase.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
    .slice(0, 120).replace(/-+$/, '') || 'untitled-post';
  const frontmatter = { title, slug, type: 'blog', lang, date, tags, draft: src.draft !== false };
  const markdown = `---\ntitle: "${title}"\nslug: ${slug}\ntype: blog\nlang: ${lang}\ndate: ${date}\ntags: [${tags.map((t) => `"${t}"`).join(', ')}]\ndraft: ${frontmatter.draft}\n---\n\n# ${title}\n\nWrite your post here…\n`;
  return { frontmatter, markdown };
}

/** Round 29: MD|MDX document mode contract (InkForge parity). An
 * explicit user choice (`override`) always wins over content
 * sniffing — a .md file still containing component text reads MD, so
 * the toggle never lies or bounces back. Without an override the
 * extension decides, then allowlisted component usage. */
export type MdxDocMode = 'md' | 'mdx';
export function mdxDocMode(fileName: unknown, source?: unknown, override?: unknown): MdxDocMode {
  if (override === 'md' || override === 'mdx') return override;
  if (/\.mdx$/i.test(String(fileName || ''))) return 'mdx';
  return mdxComponentInventory(typeof source === 'string' ? source : '').length ? 'mdx' : 'md';
}
export function mdxModeFileName(fileName: unknown, mode: unknown): string {
  // Filename only, never a path: separators/control chars from a synced
  // name must not smuggle directories into a download/save name, and a
  // dot/space-only base (Windows-illegal trailing dots) -> untitled.
  const raw = typeof fileName === 'string' ? fileName : '';
  // eslint-disable-next-line no-control-regex
  const name = (raw.split(/[\\/]/).pop() ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 255);
  const base = name.replace(/\.(md|mdx|markdown|txt)$/i, '').replace(/[.\s]+$/, '').trim() || 'untitled';
  return base + (mode === 'mdx' ? '.mdx' : '.md');
}
