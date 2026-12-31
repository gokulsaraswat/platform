import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Footer, LegalPage, footerPages, pagePath } from '../dist/index.js';

const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);

test('pagePath joins base path and slug', () => {
  assert.equal(pagePath('', 'privacy'), '/privacy');
  assert.equal(pagePath('/gspace', 'privacy'), '/gspace/privacy');
  assert.equal(pagePath('/gspace/', 'faq'), '/gspace/faq');
});

test('Footer links all shared pages under basePath', () => {
  const html = renderToStaticMarkup(h(Footer, { siteName: 'GSpace', basePath: '/gspace', year: 2026 }));
  const links = hrefs(html);
  for (const p of footerPages) assert.ok(links.includes(`/gspace/${p.slug}`), `missing ${p.slug}`);
  assert.match(html, /© 2026 GSpace\. All rights reserved\./);
  assert.doesNotMatch(html, /gk-footer__top/);
});

test('Footer renders columns and socials, routing internal links through linkComponent', () => {
  const RouterLink = ({ href, className, children }) => h('a', { href, className, 'data-router': '' }, children);
  const html = renderToStaticMarkup(
    h(Footer, {
      siteName: 'Portfolio',
      tagline: 'Backend engineer',
      columns: [{ title: 'Explore', links: [{ label: 'Blog', href: '/blog' }, { label: 'Ext', href: 'https://example.com' }] }],
      socials: [{ label: 'GitHub', href: 'https://github.com/gokulsaraswat', icon: h('svg') }],
      linkComponent: RouterLink,
    }),
  );
  assert.match(html, /<a href="\/blog" class="gk-footer__link" data-router="">Blog<\/a>/);
  assert.match(html, /<a class="gk-footer__link" href="https:\/\/example.com" aria-label="Ext \(opens in new tab\)" target="_blank" rel="noopener noreferrer">Ext<\/a>/);
  assert.match(html, /aria-label="GitHub \(opens in new tab\)"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.equal((html.match(/data-router/g) ?? []).length, 1 + footerPages.length);
});

test('LegalPage renders a marked placeholder for every shared page', () => {
  for (const p of footerPages) {
    const html = renderToStaticMarkup(h(LegalPage, { slug: p.slug, siteName: 'Portfolio' }));
    assert.match(html, new RegExp(`<h1 class="gk-legal__title">${p.title}</h1>`));
    assert.match(html, /data-placeholder=""/);
    assert.doesNotMatch(html, /mailto:/);
  }
  const withEmail = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: 'P', contactEmail: 'a@b.c' }));
  assert.match(withEmail, /href="mailto:a@b.c"/);
});

test('LegalPage rejects unknown slugs', () => {
  assert.throws(() => renderToStaticMarkup(h(LegalPage, { slug: 'nope', siteName: 'P' })), /Unknown footer page/);
});

test('pagePath never produces an off-origin URL', () => {
  assert.equal(pagePath('//evil.example', 'privacy'), '/privacy');
  assert.equal(pagePath('https://evil.example/gspace/', 'faq'), '/gspace/faq');
  assert.equal(pagePath('gspace', 'about'), '/gspace/about');
  assert.ok(Object.isFrozen(footerPages));
});

test('Footer renders unsafe hrefs as plain text, duplicates do not collide', () => {
  const html = renderToStaticMarkup(
    h(Footer, {
      siteName: 'P',
      columns: [{ title: 'X', links: [
        { label: 'Evil', href: 'javascript:alert(1)' },
        { label: 'Off', href: '//evil.example' },
        { label: 'Same', href: '/same' },
        { label: 'Same', href: '/same' },
      ] }],
      socials: [{ label: 'Bad', href: 'data:text/html,x' }],
    }),
  );
  assert.doesNotMatch(html, /javascript:|evil\.example|data:text/);
  assert.match(html, /<span class="gk-footer__link">Evil<\/span>/);
  assert.equal((html.match(/href="\/same"/g) ?? []).length, 2);
});

test('LegalPage only links a plausible contact email', () => {
  const bad = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: 'P', contactEmail: 'a@b.c?subject=x' }));
  assert.doesNotMatch(bad, /mailto:/);
});

test('pagePath cannot escape via backslash, dot segments, query or fragment', () => {
  assert.equal(pagePath('/\\evil.example', 'privacy'), '/privacy');
  assert.equal(new URL(pagePath('/\\evil.example', 'privacy'), 'https://app.example/').origin, 'https://app.example');
  assert.equal(pagePath('/gspace/../admin', 'privacy'), '/admin/privacy');
  assert.equal(pagePath('/../../etc', 'privacy'), '/etc/privacy');
  assert.equal(pagePath('?x=1', 'privacy'), '/privacy');
  assert.equal(pagePath('/gspace#top', 'faq'), '/gspace/faq');
  assert.throws(() => pagePath('/gspace', '../../evil'), /Unknown footer page/);
  assert.ok(footerPages.every((p) => Object.isFrozen(p)));
});

test('Footer drops bare/opaque hrefs; LegalPage drops encoded contact emails', () => {
  const html = renderToStaticMarkup(
    h(Footer, {
      siteName: 'P',
      columns: [{ title: 'X', links: [
        { label: 'Mail', href: 'mailto:' },
        { label: 'Call', href: 'tel:' },
        { label: 'Opaque', href: 'https:foo' },
        { label: 'Real mail', href: 'mailto:a@b.co' },
        { label: 'Real call', href: 'tel:+91-99999-99999' },
      ] }],
    }),
  );
  assert.doesNotMatch(html, /href="mailto:"|href="tel:"|href="https:foo"/);
  assert.match(html, /href="mailto:a@b\.co"/);
  assert.match(html, /href="tel:\+91-99999-99999"/);
  const bad = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: 'P', contactEmail: 'a%0ABcc:x@b.co' }));
  assert.doesNotMatch(bad, /mailto:/);
});

test('round 8: Footer whitespace/empty columns, dot-segment and private-host hrefs, LegalPage guards', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: ' ',
    columns: [
      { title: '', links: [{ label: 'X', href: '/x' }] },
      { title: 'Empty', links: [] },
      { title: 'Real', links: [
        { label: ' ', href: '/y' },
        { label: 'Esc', href: '/app/%2e%2e/admin' },
        { label: 'Priv', href: 'https://127.0.0.1/x' },
        { label: 'Ok', href: ' https://example.com/x ' },
      ] },
    ],
    socials: [{ label: ' ', href: 'https://example.com' }],
  }));
  assert.doesNotMatch(html, /aria-label=""|gk-footer__heading"><\/h2>/);
  assert.doesNotMatch(html, /href="\/app\/%2e%2e\/admin"|href="https:\/\/127\.0\.0\.1/);
  assert.match(html, /href="https:\/\/example\.com\/x" aria-label="Ok \(opens in new tab\)" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /gk-footer__socials/);
  assert.equal(pagePath('/app/..;/admin', 'privacy'), '/admin/privacy');
  const legal = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: {}, contactEmail: {} }));
  assert.doesNotMatch(legal, /mailto:|\[object/);
});

test('round 9: Footer tel digits and href cap, LegalPage email cap', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'X',
    columns: [{ title: 'C', links: [
      { label: 'Punct', href: 'tel:+---' },
      { label: 'Long', href: '/' + 'a'.repeat(2048) },
      { label: 'Emergency', href: 'tel:112' },
    ] }],
  }));
  assert.doesNotMatch(html, /href="tel:\+---"/);
  assert.doesNotMatch(html, /href="\/aaaa/);
  assert.match(html, /href="tel:112"/);
  const legal = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: 'X', contactEmail: 'a'.repeat(321) + '@b.co' }));
  assert.doesNotMatch(legal, /mailto:|gk-legal__contact/);
});

test('round 10: footer mailto separators are plain text, render caps', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'X',
    columns: [{ title: 'Work', links: [{ label: 'Mail', href: 'mailto:a,b@c.co' }, { label: 'Ok', href: 'mailto:a@c.co' }] }],
    socials: Array.from({ length: 30 }, (_, i) => ({ label: 'S' + i, href: 'https://example.com/' + i })),
  }));
  assert.doesNotMatch(html, /href="mailto:a,b@c\.co"/);
  assert.match(html, /href="mailto:a@c\.co"/);
  assert.doesNotMatch(html, />S29</);
});

test('round 11: Footer IPv6/internal hosts are plain text, mailto dup rejected, labels capped', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'S'.repeat(500), year: 2026,
    columns: [{ title: 'T'.repeat(500), links: [
      { label: 'v6loop', href: 'https://[::1]/admin' },
      { label: 'v6link', href: 'https://[fe80::1]/' },
      { label: 'v6ula', href: 'https://[fd00::1]/' },
      { label: 'v6mapped', href: 'https://[::ffff:7f00:1]/' },
      { label: 'internal', href: 'https://metadata.google.internal/' },
      { label: 'maildup', href: 'mailto:a@b.co?subject=x&body=y&subject=z' },
      { label: 'L'.repeat(500), href: '/ok' },
    ] }],
  }));
  for (const bad of ['[::1]', 'fe80', 'fd00', '::ffff', 'google.internal', 'subject=z'])
    assert.ok(!html.includes(`href="https://${bad}`) && !html.includes('mailto:a@b.co'), bad);
  assert.ok(html.includes('href="/ok"'));
  assert.ok(!html.includes('S'.repeat(121)) && !html.includes('L'.repeat(201)));
});

test('round 12: footer caps after filtering, bidi stripped, empty name, test-net plain text', () => {
  const junk = Array.from({ length: 12 }, (_, i) => ({ title: '', links: [{ label: `J${i}`, href: '/x' }] }));
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'S\u202eite', year: 2026,
    columns: [...junk, { title: 'Real', links: [{ label: 'RealLink', href: '/real' },
      { label: 'Doc', href: 'https://203.0.113.1/x' }] }],
  }));
  assert.match(html, /RealLink/);
  assert.doesNotMatch(html, /\u202e/);
  assert.doesNotMatch(html, /href="https:\/\/203\.0\.113\.1/);
  const bare = renderToStaticMarkup(h(Footer, { siteName: '', tagline: 'T', year: 2026 }));
  assert.doesNotMatch(bare, /gk-footer__name/);
  assert.match(bare, /© 2026\. All rights reserved\./);
  const legal = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: '' }));
  assert.match(legal, /the final Privacy Policy is pending review/);
  assert.equal(pagePath('/' + 'a'.repeat(3000), 'privacy'), '/privacy');
});

test('round 13: Footer query %2f links, overlong/bidi plain text, bidi-only social dropped', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'GSpace',
    columns: [{ title: 'Work', links: [
      { label: 'Query', href: '/app?next=%2fhome' },
      { label: 'Overlong', href: '/%c0%afevil.example' },
      { label: 'BidiMail', href: 'mailto:a\u202e@b.com' },
    ] }],
    socials: [{ label: '\u202e\u2066', href: 'https://example.com' }, { label: 'Site', href: 'https://example.com' }],
  }));
  assert.ok(hrefs(html).includes('/app?next=%2fhome'));
  assert.ok(!hrefs(html).some((x) => x.includes('%c0')));
  assert.ok(!hrefs(html).some((x) => x.startsWith('mailto:')));
  assert.ok(!html.includes('aria-label=""'));
  assert.equal(pagePath('/a/%c0%af/b', 'privacy'), '/a/%25c0%af/b/privacy');
  const legal = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: 'Safe\u202egnp', contactEmail: 'x\u202e@y' }));
  assert.ok(!legal.includes('\u202e'));
});

test('round 14: Footer intranet/double-encoded plain text, new-tab names, pagePath double-encode', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'X', year: 2026,
    columns: [{ title: 'C', links: [
      { label: 'Lan', href: 'https://router.lan/x' },
      { label: 'Dbl', href: '/%252f%252fevil.example' },
      { label: 'V6', href: 'https://[64:ff9b::7f00:1]/x' },
      { label: 'Ok', href: 'https://example.com' },
    ] }],
  }));
  assert.doesNotMatch(html, /href="https:\/\/router\.lan|href="\/%252f|64:ff9b/);
  assert.match(html, /aria-label="Ok \(opens in new tab\)"/);
  assert.equal(pagePath('/%252e%252e/admin', 'privacy'), '/%25252e%25252e/admin/privacy');
  const legal = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: '\u202e', contactEmail: '\u202e' }));
  assert.doesNotMatch(legal, /for\s+is pending|Questions:/);
});

test('round 15: Footer single-label/site-local/Teredo/6to4 plain text, pagePath %3b dot segment', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'X', year: 2026,
    columns: [{ title: 'C', links: [
      { label: 'Intra', href: 'https://intranet/x' },
      { label: 'SiteLocal', href: 'https://[fec0::1]/x' },
      { label: 'Teredo', href: 'https://[2001:0:7f00:1::]/x' },
      { label: '6to4', href: 'https://[2002:7f00:1::]/x' },
      { label: 'Port0', href: 'https://example.com:0/x' },
      { label: 'Triple', href: '/%25252fevil.example' },
      { label: 'Ok', href: 'https://[2001:4860:4860::8888]/x' },
    ] }],
  }));
  assert.doesNotMatch(html, /href="https:\/\/intranet|fec0|2001:0:|2002:|example\.com:0|%25252f/);
  assert.match(html, /2001:4860/);
  assert.equal(pagePath('/app/%2e%2e%3bfoo/privacy', 'terms'), '/privacy/terms'); // ..%3b pops like ..;
  assert.throws(() => pagePath('/app', Object.create(null)), /Unknown footer page: object/);
  assert.throws(() => renderToStaticMarkup(h(LegalPage, { slug: Object.create(null), siteName: 'X' })), /Unknown footer page: object/);
});

test('round 16: Footer intranet/reserved/bad-label hosts plain text, bidi-only column link dropped', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'X', year: 2026,
    columns: [{ title: 'C', links: [
      { label: 'Home', href: 'https://router.home/x' },
      { label: 'Onion', href: 'https://foo.onion/x' },
      { label: 'Underscore', href: 'https://foo_bar.example.com/x' },
      { label: 'EmptyLabel', href: 'https://example..com/x' },
      { label: 'DotSemi', href: '/app/..%3b/admin' },
      { label: 'MailEnc', href: 'mailto:a%2cb@b.com' },
      { label: '\u202e', href: '/secret' },
      { label: '\u200b', href: '/invisible' },
      { label: 'Ok', href: 'https://example.com/x' },
    ] }],
  }));
  assert.doesNotMatch(html, /router\.home|foo\.onion|foo_bar|example\.\.com|%3b|a%2cb|\/secret|\/invisible/);
  assert.match(html, /href="https:\/\/example\.com\/x"/);
});

test('round 17: Footer dead mailto/tel/v6 plain text, LegalPage localhost email unlinked', () => {
  const html = renderToStaticMarkup(h(Footer, {
    siteName: 'P', year: 2026,
    columns: [{ title: 'C', links: [
      { label: 'MailAt', href: 'mailto:a%40b@example.com' },
      { label: 'MailLocal', href: 'mailto:a@localhost' },
      { label: 'TelLong', href: 'tel:+1234567890123456' },
      { label: 'V6Special', href: 'https://[2001:100::1]/x' },
      { label: 'V6Srv6', href: 'https://[5f00::1]/x' },
      { label: 'V6Public', href: 'https://[2606:4700:4700::1111]/x' },
      { label: 'TelOk', href: 'tel:+919999999999' },
    ] }],
  }));
  assert.doesNotMatch(html, /a%40b|mailto:a@localhost|tel:\+1234567890123456|2001:100|5f00/);
  assert.match(html, /href="https:\/\/\[2606:4700:4700::1111\]\/x"/);
  assert.match(html, /href="tel:\+919999999999"/);
  const legal = renderToStaticMarkup(h(LegalPage, { slug: 'privacy', siteName: 'P', contactEmail: 'a@localhost' }));
  assert.doesNotMatch(legal, /href="mailto:/);
});
