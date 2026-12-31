/** Pages every app links from its footer. Slugs are paths relative to the app's base path. */
export const footerPages = [
  { slug: 'privacy', title: 'Privacy Policy' },
  { slug: 'terms', title: 'Terms of Service' },
  { slug: 'cookies', title: 'Cookie Policy' },
  { slug: 'data-deletion', title: 'Data Deletion Request' },
  { slug: 'accessibility', title: 'Accessibility Statement' },
  { slug: 'sitemap', title: 'Sitemap' },
  { slug: 'faq', title: 'FAQ' },
  { slug: 'about', title: 'About' },
  { slug: 'contact', title: 'Contact' },
] as const;
// Freeze entries too: a mutated slug would rewrite every footer link.
for (const page of footerPages) Object.freeze(page);
Object.freeze(footerPages);

export type FooterPageSlug = (typeof footerPages)[number]['slug'];

// Capped/control-stripped/null-prototype-safe echo for error text.
export const echoSlug = (v: unknown): string =>
  [...(typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' ? String(v) : typeof v).slice(0, 128)]
    // eslint-disable-next-line no-control-regex
    .map((ch) => (/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(ch) ? ' ' : ch)).slice(0, 64).join('');

/**
 * Joins a base path (e.g. "/gspace") and a slug into an absolute path.
 * A protocol-relative or absolute-URL basePath is reduced to its path so a
 * misconfigured base can never turn footer links into off-origin URLs.
 */
export const pagePath = (basePath: string, slug: FooterPageSlug): string => {
  if (!footerPages.some((page) => page.slug === slug)) throw new Error(`Unknown footer page: ${echoSlug(slug)}`);
  // Browsers treat backslashes as slashes in URLs, so '/\\evil.example'
  // would resolve protocol-relative (off-origin) if joined verbatim.
  // A megabyte basePath is a misconfiguration, not a path: fall back to
  // root instead of shipping it into every footer href.
  let base = (typeof basePath === 'string' && basePath.length <= 2048 ? basePath : '').trim().replace(/\\/g, '/');
  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(base) || base.startsWith('//')) base = new URL(base, 'https://placeholder.invalid').pathname;
  } catch {
    base = '';
  }
  // Drop any query/fragment and resolve dot segments, clamped at the root,
  // so a misconfigured base cannot escape to a sibling app path either.
  const segments: string[] = [];
  for (const segment of base.split(/[?#]/)[0].split('/')) {
    if (!segment || /^(\.|%2e)((;|%3b).*)?$/i.test(segment)) continue;
    // %-encoded dots resolve as dot segments on many servers too, and
    // '..%3bfoo' becomes '..;foo' (path params stripped to '..').
    if (/^(\.|%2e){2}((;|%3b).*)?$/i.test(segment)) segments.pop();
    else segments.push(
      [...segment]
        .map((ch) => (ch.charCodeAt(0) <= 0x20 || ch.charCodeAt(0) === 0x7f ? encodeURIComponent(ch) : ch))
        .join('')
        // Encoded separators inside a segment (%2f, %5c, %00-%1f, %7f)
        // are decoded back to / \ or controls by many servers/proxies,
        // re-opening the traversal this function exists to clamp
        // (/%2e%2e%2fadmin). Double-encode just those sequences.
        // One pass: double-encoded (%252f) and single (%2f) alike get
        // exactly one more layer, so neither single- nor double-
        // decoding servers can reopen traversal.
        .replace(/%((?:25)+(2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f|c0|c1)|2f|5c|0[0-9a-f]|1[0-9a-f]|7f|c0|c1)/gi, '%25$1'),
    );
  }
  return `/${[...segments, slug].join('/')}`;
};
