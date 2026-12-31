import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHubConfig, appIds, appLiveUrls, roles, ALL_APPS, accessRequestStatuses } from '../dist/index.js';

const tile = (over = {}) => ({ id: 'gspace', name: 'GSpace', href: '/gspace', mode: 'bundled', enabled: true, ...over });

test('exports the agreed app ids and roles', () => {
  assert.deepEqual(appIds, ['hub', 'admin', 'portfolio', 'gspace', 'studio', 'gym', 'converter']);
  assert.deepEqual(accessRequestStatuses, ['pending', 'approved', 'denied']);
  assert.deepEqual(roles, ['super_admin', 'admin', 'member']);
  assert.equal(ALL_APPS, '*');
});

test('accepts a valid config', () => {
  const config = { version: 1, apps: [tile(), tile({ id: 'portfolio', href: 'https://example.vercel.app', mode: 'external' })] };
  assert.deepEqual(parseHubConfig(config), config);
});

test('rejects invalid configs', () => {
  const bad = [
    { version: 2, apps: [] },
    { version: 1, apps: [tile({ id: 'unknown' })] },
    { version: 1, apps: [tile({ mode: 'iframe' })] },
    { version: 1, apps: [tile({ mode: 'external', href: '/gspace' })] },
    { version: 1, apps: [tile({ mode: 'external', href: 'http://insecure.example' })] },
    { version: 1, apps: [tile({ href: 'gspace' })] },
    { version: 1, apps: [tile({ name: '' })] },
    { version: 1, apps: [tile(), tile()] },
  ];
  for (const config of bad) assert.throws(() => parseHubConfig(config), JSON.stringify(config));
});

test('canonical live URLs cover the five live apps, https only', () => {
  assert.deepEqual(Object.keys(appLiveUrls).sort(), ['admin', 'gspace', 'hub', 'portfolio', 'studio']);
  for (const url of Object.values(appLiveUrls)) assert.match(url, /^https:\/\//);
});

test('rejects protocol-relative and credentialed tile hrefs', () => {
  const bad = [
    tile({ href: '//evil.example/gspace' }),
    tile({ href: '/\\evil.example' }),
    tile({ href: 'https://', mode: 'external' }),
    tile({ href: 'https://user:pass@example.com', mode: 'external' }),
    tile({ href: 'https://example.com/a b', mode: 'external' }),
    tile({ name: '   ' }),
  ];
  for (const t of bad) assert.throws(() => parseHubConfig({ version: 1, apps: [t] }), JSON.stringify(t));
  assert.equal(parseHubConfig({ version: 1, apps: [tile({ name: ' GSpace ' })] }).apps[0].name, 'GSpace');
});

test('shared constants are frozen at runtime', async () => {
  const { appLiveUrls: urls } = await import('../dist/index.js');
  assert.ok(Object.isFrozen(appIds) && Object.isFrozen(roles) && Object.isFrozen(urls));
});

test('hub config needs at least one tile and a real tile path', () => {
  assert.throws(() => parseHubConfig({ version: 1, apps: [] }));
  for (const href of ['/#', '/?x=1', '/#apps'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href })] }), href);
  assert.equal(parseHubConfig({ version: 1, apps: [tile({ href: '/' })] }).apps[0].href, '/');
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: 'https://.example.com', mode: 'external' })] }));
});

test('round 5: hub config strict, dot-segment tile paths rejected', () => {
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile()], extra: true }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ colour: 'red' })] }));
  for (const href of ['/../admin', '/%2e%2e/admin', '/gspace/%2E%2E/admin', '/gspace/./x'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href })] }), href);
});

test('round 7: encoded separators in tile paths are not local paths', () => {
  for (const href of ['/%2f%2fevil.example', '/%5cevil.example', '/a%2fb', '/%00admin'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href })] }), href);
  assert.equal(parseHubConfig({ version: 1, apps: [tile({ href: '/gspace%20app' })] }).apps[0].href, '/gspace%20app');
});

test('round 8: tile dot-segment query bypass, private external host, name cap', () => {
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/app/%2e%2e?x' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/app/..;/admin' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ mode: 'external', href: 'https://127.0.0.1/x' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ name: 'x'.repeat(81) })] }));
});

test('round 10: hub apps capped at the app-id count', () => {
  const apps = Array.from({ length: appIds.length + 1 }, (_, i) => tile({ id: appIds[i % appIds.length] }));
  assert.throws(() => parseHubConfig({ version: 1, apps }));
});

test('round 12: internal/test-net hosts and bidi tile names rejected', () => {
  for (const href of ['https://metadata.google.internal/latest', 'https://foo.internal/x',
    'https://192.0.2.1/x', 'https://198.51.100.1/x', 'https://203.0.113.1/x'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href, mode: 'external' })] }), href);
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ name: 'Safe\u202egnp' })] }));
});

test('round 13: query %2f is a value, overlong UTF-8 path rejects', () => {
  assert.equal(parseHubConfig({ version: 1, apps: [tile({ href: '/gspace?next=%2fhome' })] }).apps[0].href, '/gspace?next=%2fhome');
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/%c0%afevil.example' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/gspace/%c1%9cevil' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/%2f%2fevil.example' })] }));
});

test('round 14: intranet suffixes, double-encoded paths, all-disabled hub', () => {
  for (const href of ['https://router.lan/x', 'https://nas.home.arpa/x'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href, mode: 'external' })] }), href);
  for (const href of ['/%252f%252fevil.example', '/app/%252e%252e/admin', '/%255cevil'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href })] }), href);
  assert.equal(parseHubConfig({ version: 1, apps: [tile({ href: '/gspace?next=%252fhome' })] }).apps[0].href, '/gspace?next=%252fhome');
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ enabled: false })] }));
  assert.ok(parseHubConfig({ version: 1, apps: [tile({ enabled: false }), tile({ id: 'hub', href: '/' })] }));
});

test('round 15: dead https hosts (label/port) and triple-encoded paths rejected', () => {
  for (const href of [`https://${'a'.repeat(64)}.example/`, 'https://example.com:0/'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href, mode: 'external' })] }), href);
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/%25252fevil.example' })] }));
  assert.ok(parseHubConfig({ version: 1, apps: [tile({ href: 'https://example.com:8443/', mode: 'external' })] }));
});

test('round 16: intranet/reserved hosts, ..%3b segment, invisible tile name rejected', () => {
  for (const href of ['https://router.home/x', 'https://box.corp/x', 'https://box.intranet/x',
      'https://foo.invalid/x', 'https://foo.test/x', 'https://foo.example/x', 'https://foo.onion/x'])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href, mode: 'external' })] }), href);
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href: '/app/..%3b/admin' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ name: '\u200b\u2060' })] }));
  assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ name: 'Safe\u200f' })] }));
});

test('round 17: public IPv6 external tile ok, special-use/254-char hosts rejected', () => {
  assert.ok(parseHubConfig({ version: 1, apps: [tile({ href: 'https://[2606:4700:4700::1111]/', mode: 'external' })] }));
  for (const href of ['https://[2001:100::1]/', `https://${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}/`])
    assert.throws(() => parseHubConfig({ version: 1, apps: [tile({ href, mode: 'external' })] }), href);
});

import { appDisplayNames, isAppId, isLiveAppId, siblingAppLinks } from '../dist/index.js';

test('sibling app links: five live apps, current excluded, junk-safe', () => {
  assert.equal(appDisplayNames.studio, 'InkForge');
  assert.ok(Object.isFrozen(appDisplayNames));
  assert.equal(isAppId('gspace'), true); assert.equal(isAppId('nope'), false);
  assert.equal(isLiveAppId('hub'), true); assert.equal(isLiveAppId('gym'), false);
  const fromAdmin = siblingAppLinks('admin');
  assert.deepEqual(fromAdmin.map((l) => l.id), ['hub', 'portfolio', 'gspace', 'studio']);
  assert.ok(fromAdmin.every((l) => l.name && l.href.startsWith('https://')));
  assert.equal(siblingAppLinks().length, 5);
  assert.equal(siblingAppLinks('junk').length, 5);
  fromAdmin[0].name = 'mutated';
  assert.notEqual(siblingAppLinks('admin')[0].name, 'mutated');
});

import { isAccessRequestStatus } from '../dist/index.js';
test('round 31: isLiveAppId rejects prototype keys; status guard', () => {
  for (const k of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) assert.equal(isLiveAppId(k), false, k);
  assert.equal(isLiveAppId('studio'), true);
  assert.equal(isAccessRequestStatus('pending'), true);
  assert.equal(isAccessRequestStatus('toString'), false);
  assert.equal(isAccessRequestStatus(null), false);
});
