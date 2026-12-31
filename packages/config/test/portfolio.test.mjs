import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePortfolioSetting,
  isPortfolioSettingKey,
  privatePortfolioSettingKeys,
  slugSchema,
  commentInputSchema,
  contactInputSchema,
  footerLinkSchema,
  socialsSchema,
  portfolioSettingSchemas,
  seoSchema,
  snippetTabSchema,
} from '../dist/index.js';

test('settings: accepts the contract defaults', () => {
  assert.equal(parsePortfolioSetting('theme.default', 'system'), 'system');
  assert.equal(parsePortfolioSetting('comments.moderation', 'pending'), 'pending');
  assert.equal(parsePortfolioSetting('hero.open_to_work', false), false);
  const ctas = [
    { label: 'View My Work', href: '/projects', variant: 'primary' },
    { label: 'Get in Touch', href: '/contact', variant: 'secondary' },
  ];
  assert.deepEqual(parsePortfolioSetting('hero.ctas', ctas), ctas);
  const sections = { blog: true, projects: true, courses: true, snippets: true, comments: true, contact: true, chat: false };
  assert.deepEqual(parsePortfolioSetting('sections', sections), sections);
});

test('settings: rejects unknown keys and bad values', () => {
  assert.throws(() => parsePortfolioSetting('no.such.key', 1));
  assert.equal(isPortfolioSettingKey('toString'), false);
  assert.throws(() => parsePortfolioSetting('theme.default', 'blue'));
  assert.throws(() => parsePortfolioSetting('site.url', 'http://insecure.example'));
  assert.throws(() => parsePortfolioSetting('hero.ctas', [{ label: 'x', href: 'javascript:alert(1)', variant: 'primary' }]));
  assert.throws(() => parsePortfolioSetting('sections', { blog: true }));
});

test('private settings are a subset of the known keys', () => {
  assert.deepEqual([...privatePortfolioSettingKeys], ['contact.notify_email', 'contact.phone']);
  for (const key of privatePortfolioSettingKeys) assert.ok(key in portfolioSettingSchemas);
});

test('slugs', () => {
  for (const ok of ['a', 'my-first-post', 'c-17']) assert.ok(slugSchema.safeParse(ok).success, ok);
  for (const bad of ['', 'My-Post', 'a--b', '-a', 'a-', 'a b', 'a_b']) assert.ok(!slugSchema.safeParse(bad).success, bad);
});

test('comment and contact input limits match the RPC rules', () => {
  const id = '3f2b8f0e-5c1a-4c1e-9d3a-0a1b2c3d4e5f';
  const base = { entity_type: 'post', entity_id: id, name: ' Ada ', body: ' Nice post ' };
  const ok = commentInputSchema.parse(base);
  assert.equal(ok.name, 'Ada');
  assert.equal(ok.parent_id, null);
  assert.ok(!commentInputSchema.safeParse({ ...base, entity_type: 'comment' }).success);
  assert.ok(!commentInputSchema.safeParse({ ...base, body: 'x' }).success);
  assert.ok(!commentInputSchema.safeParse({ ...base, body: 'x'.repeat(4001) }).success);
  assert.ok(!commentInputSchema.safeParse({ ...base, email: 'not-an-email' }).success);
  assert.ok(contactInputSchema.safeParse({ name: 'A', email: 'a@b.co', body: 'hi' }).success);
  assert.ok(!contactInputSchema.safeParse({ name: 'A', email: 'a@b.co', subject: 's'.repeat(201), body: 'hi' }).success);
});

test('footer links and socials only allow safe URLs', () => {
  assert.ok(footerLinkSchema.safeParse({ group_name: 'work', label: 'Projects', href: '/projects' }).success);
  assert.ok(footerLinkSchema.safeParse({ group_name: 'elsewhere', label: 'Email', href: 'mailto:a@b.co', external: true }).success);
  assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: 'javascript:alert(1)' }).success);
  assert.ok(!footerLinkSchema.safeParse({ group_name: 'other', label: 'x', href: '/x' }).success);
  assert.ok(socialsSchema.safeParse({ github: 'https://github.com/x' }).success);
  assert.ok(!socialsSchema.safeParse({ github: 'github.com/x' }).success);
});

test('hrefs reject protocol-relative, bare mailto and credentialed https', () => {
  for (const href of ['//evil.example', '/\\evil.example', 'mailto:', 'mailto:nope', 'https://user:pass@example.com', 'https://'])
    assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success, href);
  for (const href of ['/projects', 'https://example.com/x', 'mailto:a@b.co', 'mailto:a@b.co?subject=Hi'])
    assert.ok(footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success, href);
  assert.ok(!socialsSchema.safeParse({ github: 'https://user:pass@github.com/x' }).success);
});

test('jsonb shapes reject unknown keys instead of silently dropping typos', async () => {
  const { seoSchema, heroCtaSchema } = await import('../dist/index.js');
  assert.ok(!socialsSchema.safeParse({ githb: 'https://github.com/x' }).success);
  assert.ok(!seoSchema.safeParse({ title: 't', bogus: 1 }).success);
  assert.ok(!heroCtaSchema.safeParse({ label: 'x', href: '/x', variant: 'primary', colour: 'red' }).success);
  const sections = { blog: true, projects: true, courses: true, snippets: true, comments: true, contact: true, chat: false, extra: true };
  assert.throws(() => parsePortfolioSetting('sections', sections));
  assert.ok(!socialsSchema.safeParse({ github: 'https://.github.com/x' }).success);
});

test('round 5: remaining shapes strict, mailto headers, finite stat', async () => {
  const { statSchema, trackSchema, skillSchema, commentInputSchema } = await import('../dist/index.js');
  assert.ok(!statSchema.safeParse({ value: 1, label: 'x', bogus: 1 }).success);
  assert.ok(!statSchema.safeParse({ value: Infinity, label: 'x' }).success);
  assert.ok(!trackSchema.safeParse({ title: 't', audio_url: 'https://e.com/a.mp3', bogus: 1 }).success);
  assert.ok(!skillSchema.safeParse({ name: 'Java', bogus: 1 }).success);
  assert.ok(!commentInputSchema.safeParse({ entity_type: 'post', entity_id: '550e8400-e29b-41d4-a716-446655440000', name: 'A', body: 'hi', bogus: 1 }).success);
  for (const href of ['mailto:a@b.co?cc=evil@x.co', 'mailto:a@b.co?subject=Hi%0d%0aBcc:evil@x.co', '/../admin', '/%2e%2e/admin'])
    assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success, href);
  assert.ok(footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?subject=Hi' }).success);
});

test('round 7: encoded-separator hrefs, duplicate mailto params, caps, frozen key set', () => {
  assert.throws(() => footerLinkSchema.parse({ group_name: 'work', label: 'x', href: '/%2f%2fevil.example' }));
  assert.throws(() => footerLinkSchema.parse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?subject=x&subject=y' }));
  assert.equal(footerLinkSchema.parse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?subject=x&body=y' }).href,
    'mailto:a@b.co?subject=x&body=y');
  assert.throws(() => parsePortfolioSetting('site.title', 'x'.repeat(121)));
  assert.equal(parsePortfolioSetting('contact.phone', ''), '');
  assert.throws(() => parsePortfolioSetting('contact.phone', 'call-me-maybe'));
  assert.ok(Object.isFrozen(portfolioSettingSchemas));
  assert.throws(() => { portfolioSettingSchemas['evil.key'] = portfolioSettingSchemas['site.title']; }, TypeError);
  assert.equal(isPortfolioSettingKey('evil.key'), false);
});

test('round 8: dot-segment query/fragment bypass, private hosts, whitespace labels', async () => {
  const { heroCtaSchema, resourceLinkSchema } = await import('../dist/index.js');
  for (const href of ['/app/%2e%2e?x', '/app/..?x', '/app/%2e%2e#x', '/app/..;/admin', '/app/%2e%2e;/admin'])
    assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success, href);
  for (const url of ['https://127.0.0.1/x', 'https://192.168.1.1/x', 'https://10.0.0.5/x',
    'https://169.254.169.254/latest', 'https://172.16.0.1/x', 'https://x.localhost/x', 'https://2130706433/x'])
    assert.ok(!resourceLinkSchema.safeParse({ label: 'x', url }).success, url);
  assert.ok(resourceLinkSchema.safeParse({ label: 'x', url: 'https://8.8.8.8/x' }).success);
  assert.ok(!heroCtaSchema.safeParse({ label: '   ', href: '/x', variant: 'primary' }).success);
  assert.equal(heroCtaSchema.parse({ label: ' Go ', href: '/x', variant: 'primary' }).label, 'Go');
  assert.throws(() => parsePortfolioSetting('site.title', '   '));
});

test('round 9: href length cap, phone digit count', () => {
  assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: '/' + 'a'.repeat(2048) }).success);
  assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?subject=' + 'x'.repeat(2048) }).success);
  assert.ok(footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: '/projects' }).success);
  for (const phone of ['+', '1))))', '123456', '1234567890123456'])
    assert.throws(() => parsePortfolioSetting('contact.phone', phone), phone);
  assert.equal(parsePortfolioSetting('contact.phone', '+91 99999 99999'), '+91 99999 99999');
});

test('round 10: notify email capped, root-query href + mailto separators rejected', () => {
  assert.throws(() => parsePortfolioSetting('contact.notify_email', 'a'.repeat(160) + '@b.co'));
  assert.equal(parsePortfolioSetting('contact.notify_email', 'a@b.co'), 'a@b.co');
  for (const href of ['/?next=/x', '/#top', 'mailto:a,b@c.co', 'mailto:a#b@c.co', 'mailto:a&bcc=x@c.co'])
    assert.equal(footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success, false, href);
  assert.throws(() => parsePortfolioSetting('nope'.repeat(500), 1), (e) => e.message.length < 120);
});

test('round 11: non-adjacent duplicate mailto params rejected', () => {
  assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?subject=x&body=y&subject=z' }).success);
  assert.ok(!footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?body=y&subject=x&BODY=z' }).success);
  assert.ok(footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href: 'mailto:a@b.co?subject=x&body=y' }).success);
});

test('round 12: internal hosts, bidi display text, empty socials/seo rejected', async () => {
  const { seoSchema, heroCtaSchema, trackSchema } = await import('../dist/index.js');
  assert.ok(!socialsSchema.safeParse({ github: 'https://foo.internal/x' }).success);
  assert.ok(!socialsSchema.safeParse({}).success);
  assert.ok(!seoSchema.safeParse({ title: '' }).success);
  assert.ok(!seoSchema.safeParse({ description: '  ' }).success);
  assert.ok(!heroCtaSchema.safeParse({ label: 'Go\u202e', href: '/x', variant: 'primary' }).success);
  assert.ok(!trackSchema.safeParse({ title: 'T', audio_url: 'https://203.0.113.9/a.mp3' }).success);
  assert.throws(() => parsePortfolioSetting('site.title', 'Hi\u202e'));
  assert.throws(() => parsePortfolioSetting('x\u202e\nfake', 1),
    (e) => !/[\u202e\n]/.test(e.message));
  assert.ok(!commentInputSchema.safeParse({
    entity_type: 'post', entity_id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'A', body: 'hi\u202ethere',
  }).success);
  assert.ok(commentInputSchema.safeParse({
    entity_type: 'post', entity_id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'A', body: 'line one\nline two',
  }).success);
});

test('round 13: safeHref query %2f ok, overlong path and bidi mailto reject', () => {
  const link = (href) => footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success;
  assert.equal(link('/app?next=%2fhome'), true);
  assert.equal(link('/%c0%afevil.example'), false);
  assert.equal(link('mailto:a\u202e@b.com'), false);
  assert.equal(link('mailto:a@b.com?subject=hi'), true);
});

test('round 14: intranet/double-encoded hrefs rejected, parenthesised phone ok', () => {
  assert.throws(() => parsePortfolioSetting('site.url', 'https://router.lan/'));
  assert.equal(parsePortfolioSetting('contact.phone', '(415) 555-0132'), '(415) 555-0132');
});

test('round 15: undefined-only socials rejected, whitespace settings store empty, dead hosts rejected', () => {
  assert.ok(!socialsSchema.safeParse({ github: undefined }).success);
  assert.equal(parsePortfolioSetting('hero.greeting', '   '), '');
  assert.equal(parsePortfolioSetting('site.description', '  hi  '), 'hi');
  assert.throws(() => parsePortfolioSetting('site.url', `https://${'a'.repeat(64)}.example/`));
  assert.throws(() => parsePortfolioSetting('site.url', 'https://example.com:0/'));
  const link = (href) => footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success;
  assert.equal(link('/%25252fevil.example'), false);
});

test('round 16: reserved hosts, ..%3b, encoded mailto separators, invisible display text', () => {
  assert.throws(() => parsePortfolioSetting('site.url', 'https://router.home/'));
  assert.throws(() => parsePortfolioSetting('site.url', 'https://foo.invalid/'));
  const link = (href) => footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success;
  assert.equal(link('/app/..%3b/admin'), false);
  assert.equal(link('mailto:a%2cb@b.com'), false);
  assert.equal(link('mailto:a@b.com?subject=Hello%2C%20world'), true);
  assert.equal(footerLinkSchema.safeParse({ group_name: 'work', label: '\u200b', href: '/x' }).success, false);
  assert.equal(parsePortfolioSetting('hero.greeting', ''), '');
});

test('round 17: public IPv6 https, 254-char host, mailto %40/dead address, empty seo, snippet/phone shape', () => {
  const link = (href) => footerLinkSchema.safeParse({ group_name: 'work', label: 'x', href }).success;
  assert.equal(link('https://[2606:4700:4700::1111]/x'), true);
  for (const href of ['https://[2001:100::1]/x', 'https://[::1]/x', 'https://[fec0::1]/x',
      `https://${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}/x`,
      'mailto:a%40b@example.com', 'mailto:a%2540b@example.com', 'mailto:a@localhost',
      'mailto:.a..b@example.com', 'mailto:a@example..com'])
    assert.equal(link(href), false, href);
  assert.equal(link('mailto:a@example.com?subject=Hello'), true);
  assert.equal(seoSchema.safeParse({}).success, false);
  assert.equal(seoSchema.safeParse({ og_image: '' }).success, false);
  assert.equal(seoSchema.safeParse({ title: 't' }).success, true);
  assert.equal(snippetTabSchema.safeParse({ name: 'x', language: '...', content: 'y' }).success, false);
  assert.equal(snippetTabSchema.safeParse({ name: 'x', language: 'c++', content: 'y' }).success, true);
  for (const phone of ['+(123 456-7890)))', '1234567....'])
    assert.throws(() => parsePortfolioSetting('contact.phone', phone), phone);
  assert.equal(parsePortfolioSetting('contact.phone', '(123) 456-7890'), '(123) 456-7890');
});
