import { echoSlug, footerPages, type FooterPageSlug } from './pages.js';

export interface LegalPageProps {
  slug: FooterPageSlug;
  siteName: string;
  /** Shown as the contact line when set. */
  contactEmail?: string;
}

/** Placeholder body for a shared footer page until reviewed text exists. */
// Stored names render as page text: strip bidi/control spoofing and
// cap without splitting a surrogate pair (same rule as Footer labels).
const clean = (v: string, n = 120): string => {
  // eslint-disable-next-line no-control-regex
  const capped = v.trim().replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n);
  const whole = /[\uD800-\uDBFF]$/.test(capped) ? capped.slice(0, -1) : capped;
  // Zero-width-only names/contacts render as invisible text, not content.
  return whole.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').trim() ? whole : '';
};

export function LegalPage({ slug, siteName, contactEmail }: LegalPageProps) {
  const page = footerPages.find((p) => p.slug === slug);
  if (!page) throw new Error(`Unknown footer page: ${echoSlug(slug)}`);

  return (
    <article className="gk-legal">
      <h1 className="gk-legal__title">{page.title}</h1>
      <p className="gk-legal__placeholder" data-placeholder="">
        Placeholder: the final {page.title}
        {typeof siteName === 'string' && clean(siteName) ? ` for ${clean(siteName)}` : ''} is pending review.
      </p>
      {typeof contactEmail === 'string' && clean(contactEmail, 320) && contactEmail.trim().length <= 320 && (
        <p className="gk-legal__contact">
          Questions:{' '}
          {/^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(contactEmail.trim()) &&
          // a@localhost linked as a dead mailto; labels cap at 63 too.
          contactEmail.trim().split('@')[1].length <= 253 &&
          contactEmail.trim().split('@')[1].split('.').every((label) => label.length <= 63) ? (
            <a href={`mailto:${contactEmail.trim()}`}>{contactEmail.trim()}</a>
          ) : (
            clean(contactEmail, 320)
          )}
        </p>
      )}
    </article>
  );
}
