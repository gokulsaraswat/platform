import type { ReactNode } from 'react';
import { Anchor, type LinkComponent } from './link.js';
import { footerPages, pagePath } from './pages.js';

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  links: FooterLink[];
}

export interface FooterSocial extends FooterLink {
  /** Optional icon; the label stays as the accessible name. */
  icon?: ReactNode;
}

export interface FooterProps {
  siteName: string;
  tagline?: string;
  /** Prefix for the shared footer pages, e.g. "/gspace". Default: root. */
  basePath?: string;
  columns?: FooterColumn[];
  socials?: FooterSocial[];
  linkComponent?: LinkComponent;
  year?: number;
}

const isExternal = (href: string) => typeof href === 'string' && /^(https?:|mailto:|tel:)/i.test(href.trim());

/**
 * Only same-origin paths, fragments and http(s)/mailto/tel may become links.
 * Anything else (`javascript:`, `data:`, protocol-relative `//host`) renders
 * as plain text — footer data must never become a script or off-origin URL.
 */
const isSafeHref = (href: string): boolean => {
  if (typeof href !== 'string') return false;
  const value = href.trim();
  if (!value || value.length > 2048 || /[\s\\]/.test(value) || [...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f)) return false;
  if (value.startsWith('#')) return value.length > 1;
  // Encoded separators (/%2f%2fevil.example) decode to // on many
  // servers, re-opening the protocol-relative escape.
  if (value.startsWith('/'))
    // Dot segments (raw/%-encoded, query/fragment or '..;' params do not
    // neutralise them) resolve outside the app base the link was written for.
    // Path portion only: '?next=%2fhome' is a query value, not an escape.
    // %c0/%c1 are overlong UTF-8 some servers decode to / and \.
    return !value.startsWith('//') && !/%(2f|5c|0[0-9a-f]|1[0-9a-f]|7f|c0|c1|(?:25)+(2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f|c0|c1))/i.test(value.split(/[?#]/)[0]) &&
      !value.split(/[?#]/)[0].split('/').some((seg) => /^(\.|%2e){1,2}((;|%3b).*)?$/i.test(seg));
  // 'https:foo' is an opaque path on this origin, not an external URL;
  // bare 'mailto:'/'tel:' are dead links. Credentialed http(s) URLs
  // (https://user:pass@host) leak secrets into hrefs/history: plain text.
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      // Loopback/private/link-local targets are never public footer links.
      const host = url.hostname.replace(/\.$/, '');
      const ip = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
      // IPv6 literals arrive bracketed ([::1], [fe80::1], [fd00::1],
      // [::ffff:7f00:1] mapped loopback) and *.internal is intranet-only:
      // neither may become a public footer link.
      const v6 = host.startsWith('[') ? host.slice(1, -1).toLowerCase() : '';
      // fec0::/10 site-local, 2001::/32 Teredo and 2002::/16 6to4 embed
      // an IPv4 target (possibly loopback) inside a public-looking v6.
      const priv6 = v6 === '::1' || v6 === '::' || /^f[cd]/.test(v6) || /^fe[89a-f]/.test(v6) || /^fe[c-f]/.test(v6) ||
        v6.startsWith('ff') || v6.startsWith('::ffff:') || v6.startsWith('2001:db8:') || v6.startsWith('64:ff9b:') || v6.startsWith('100::') ||
        v6.startsWith('2001::') || /^2001:(?:[0-9a-f]{1,2}|1[0-9a-f]{2}):/.test(v6) ||
        v6.startsWith('2002:') || v6.startsWith('5f00:');
      // Single-label hosts (https://intranet/) resolve via search domains
      // to internal services; DNS labels cap at 63 chars; port 0 is dead.
      const priv = priv6 || (!v6 && !host.includes('.')) || url.port === '0' || (!v6 && host.length > 253) ||
        (!v6 && host.split('.').some((label) => label.length > 63)) ||
        // DNS label shape: underscore/empty/hyphen-edge labels parse as
        // URLs but never resolve (config-schema parity).
        (!v6 && !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/.test(host)) ||
        host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') ||
        host.endsWith('.internal') || host.endsWith('.home.arpa') || host.endsWith('.lan') ||
        host.endsWith('.home') || host.endsWith('.corp') || host.endsWith('.intranet') ||
        host.endsWith('.invalid') || host.endsWith('.test') || host.endsWith('.example') ||
        host.endsWith('.onion') || host.endsWith('.alt') ||
        (ip !== null && (Number(ip[1]) === 0 || Number(ip[1]) === 10 || Number(ip[1]) === 127 || Number(ip[1]) >= 224 ||
          (Number(ip[1]) === 100 && Number(ip[2]) >= 64 && Number(ip[2]) <= 127) ||
          (Number(ip[1]) === 169 && Number(ip[2]) === 254) ||
          (Number(ip[1]) === 172 && Number(ip[2]) >= 16 && Number(ip[2]) <= 31) ||
          (Number(ip[1]) === 192 && (Number(ip[2]) === 168 || Number(ip[2]) === 0)) ||
          (Number(ip[1]) === 198 && (Number(ip[2]) === 18 || Number(ip[2]) === 19)) ||
          // TEST-NET documentation ranges are non-routable, never public links.
          (Number(ip[1]) === 192 && Number(ip[2]) === 0 && Number(ip[3]) === 2) ||
          (Number(ip[1]) === 198 && Number(ip[2]) === 51 && Number(ip[3]) === 100) ||
          (Number(ip[1]) === 203 && Number(ip[2]) === 0 && Number(ip[3]) === 113)));
      return Boolean(url.hostname) && !url.username && !url.password && !priv;
    } catch {
      return false;
    }
  }
  return (/^mailto:[^@\s?<>,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+@[^@\s?<>,;&#/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+(\?(subject|body)=[^&\s]*(&(subject|body)=[^&\s]*)?)?$/i.test(value) &&
      !/%0[da]/i.test(value) &&
      // Encoded address separators (%2c) decode to extra recipients.
      !/%(?:25)*(2c|3b|26|3f|23|2f|5c|40)/i.test(value.split('?')[0]) &&
      // Non-adjacent duplicates (?subject=a&body=b&subject=c) too.
      (() => { const keys = (value.split('?')[1] ?? '').split('&').filter(Boolean).map((kv) => kv.split('=')[0].toLowerCase());
        return new Set(keys).size === keys.length; })() &&
      // Dead address shapes (a@localhost, a@example..com, .a..b@…)
      // render as plain text, like the config mailto rule.
      (() => { const address = value.slice('mailto:'.length).split('?')[0];
        const at = address.lastIndexOf('@');
        if (at < 1) return false;
        const local = address.slice(0, at);
        const domain = address.slice(at + 1).replace(/\.$/, '').toLowerCase();
        return !local.startsWith('.') && !local.endsWith('.') && !local.includes('..') &&
          domain.length <= 253 && domain.includes('.') &&
          /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) &&
          domain.split('.').every((label) => label.length <= 63) &&
          !/(^|\.)(localhost|local|internal|lan|home|corp|intranet|alt|example|invalid|test|onion)$/.test(domain); })()) ||
    // tel:+--- is punctuation, not a number; require at least 3 digits
    // (shortest real dial strings are emergency codes like 112).
    (/^tel:\+?[\d().-]+$/i.test(value) && value.replace(/\D/g, '').length >= 3 &&
      value.replace(/\D/g, '').length <= 15); // E.164 maximum, like config phone
};

export function Footer({
  siteName,
  tagline,
  basePath = '',
  columns = [],
  socials = [],
  linkComponent: Link = Anchor,
  year = new Date().getFullYear(),
}: FooterProps) {
  // JS/data callers: null link rows or object labels/titles used to crash
  // the whole footer render; drop rows that cannot render as text links.
  const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
  // Render caps: a megabyte stored label/title/tagline must not ship.
  // Stored labels also lose bidi overrides/controls, which would spoof
  // the link text ("Safe\u202Egnp") for sighted and AT users alike.
  const cap = (v: string, n: number): string => {
    // eslint-disable-next-line no-control-regex
    const capped = v.replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n);
    return /[\uD800-\uDBFF]$/.test(capped) ? capped.slice(0, -1) : capped; // no lone surrogate at cap
  };
  // Caps apply after dropping unrenderable rows: slicing first let 12
  // junk columns (or 50 junk links) push every valid one out.
  const visible = (v: string): boolean => v.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').trim() !== '';
  const safeColumns = (Array.isArray(columns) ? columns : [])
    .filter((c) => c && Array.isArray(c.links) && text(c.title))
    .map((c) => ({ title: cap(c.title, 120), links: c.links.filter((l) => l && text(l.label)).map((l) => ({ ...l, label: cap(l.label, 200) })).filter((l) => visible(l.label)).slice(0, 50) }))
    // A column whose title was only bidi/controls, or with no links, is
    // navigation noise for assistive tech; drop it whole.
    .filter((c) => visible(c.title) && c.links.length > 0)
    .slice(0, 12);
  // Bidi/control-only social labels cap to '' — an icon link with
  // aria-label="" has no accessible name; drop like empty columns.
  const safeSocials = (Array.isArray(socials) ? socials : []).filter((s) => s && text(s.label))
    .map((s) => ({ ...s, label: cap(s.label, 200) })).filter((s) => visible(s.label)).slice(0, 20);
  const safeName = text(siteName) && visible(cap(siteName, 120)) ? cap(siteName, 120) : '';
  const safeTagline = text(tagline) && visible(cap(tagline, 300)) ? cap(tagline, 300) : undefined;
  const safeYear = Number.isInteger(year) && year >= 1970 && year <= 9999 ? year : new Date().getFullYear();
  const hasTop = Boolean(safeTagline) || safeColumns.length > 0 || safeSocials.length > 0;

  return (
    <footer className="gk-footer">
      <div className="gk-footer__inner">
        {hasTop && (
          <div className="gk-footer__top">
            <div className="gk-footer__brand">
              {safeName.trim() !== '' && <p className="gk-footer__name">{safeName}</p>}
              {safeTagline && <p className="gk-footer__tagline">{safeTagline}</p>}
              {safeSocials.length > 0 && (
                <ul className="gk-footer__socials">
                  {safeSocials.map((s, i) => (
                    <li key={`${s.href}-${s.label}-${i}`}>
                      {isSafeHref(s.href) ? (
                        <a
                          className="gk-footer__social"
                          href={typeof s.href === 'string' ? s.href.trim() : s.href}
                          aria-label={/^https?:/i.test(typeof s.href === 'string' ? s.href.trim() : '') ? `${s.label} (opens in new tab)` : s.icon ? s.label : undefined}
                          target={/^https?:/i.test(typeof s.href === 'string' ? s.href.trim() : '') ? '_blank' : undefined}
                          rel={/^https?:/i.test(typeof s.href === 'string' ? s.href.trim() : '') ? 'noopener noreferrer' : undefined}
                        >
                          {s.icon ?? s.label}
                        </a>
                      ) : (
                        <span className="gk-footer__social">{s.icon ?? s.label}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {safeColumns.map((col, ci) => (
              <nav key={`${col.title}-${ci}`} className="gk-footer__column" aria-label={col.title}>
                <h2 className="gk-footer__heading">{col.title}</h2>
                <ul className="gk-footer__list">
                  {col.links.map((l, i) => (
                    <li key={`${l.href}-${l.label}-${i}`}>
                      {!isSafeHref(l.href) ? (
                        <span className="gk-footer__link">{l.label}</span>
                      ) : isExternal(l.href) ? (
                        <a
                          className="gk-footer__link"
                          href={typeof l.href === 'string' ? l.href.trim() : l.href}
                          aria-label={/^https?:/i.test(typeof l.href === 'string' ? l.href.trim() : '') ? `${l.label} (opens in new tab)` : undefined}
                          target={/^https?:/i.test(typeof l.href === 'string' ? l.href.trim() : '') ? '_blank' : undefined}
                          rel={/^https?:/i.test(typeof l.href === 'string' ? l.href.trim() : '') ? 'noopener noreferrer' : undefined}
                        >
                          {l.label}
                        </a>
                      ) : (
                        <Link className="gk-footer__link" href={typeof l.href === 'string' ? l.href.trim() : l.href}>
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        )}
        <div className="gk-footer__bottom">
          <p className="gk-footer__copyright">
            &copy; {safeYear}{safeName.trim() !== '' ? ` ${safeName}` : ''}. All rights reserved.
          </p>
          <nav aria-label="Legal and site information">
            <ul className="gk-footer__legal">
              {footerPages.map((p) => (
                <li key={p.slug}>
                  <Link className="gk-footer__link" href={pagePath(basePath, p.slug)}>
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
