import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createElement as h, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { audit } from '../scripts/contrast.mjs';
import * as v1 from '../dist/index.js';
import * as v2 from '../dist/v2/index.js';

const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const source = JSON.parse(readFileSync(new URL('../src/v2/flavors.json', import.meta.url), 'utf8'));
const tokens = read('v2/tokens.css');
const declared = new Set([...tokens.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]));
const referenced = (css) => new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
const local = (name) => name.startsWith('--_');

test('generated files are in sync with flavors.json', () => {
  const gen = fileURLToPath(new URL('../scripts/gen.mjs', import.meta.url));
  assert.doesNotThrow(() => execFileSync(process.execPath, [gen, '--check'], { stdio: 'pipe' }), 'run npm run gen -w @gokulsaraswat/ui');
});

test('every flavor defines the same color tokens in light and dark', () => {
  const [first, ...rest] = Object.values(source.flavors);
  const keys = Object.keys(first.light).sort();
  for (const f of [first, ...rest]) {
    assert.deepEqual(Object.keys(f.light).sort(), keys, `${f.label} light`);
    assert.deepEqual(Object.keys(f.dark).sort(), keys, `${f.label} dark`);
    for (const v of [...Object.values(f.light), ...Object.values(f.dark)]) assert.match(v, /^(#[0-9A-F]{6}|rgba\(.+\)|\d+ \d+ \d+)$/);
  }
});

test('every text and UI color pair meets WCAG 2.2 AA in every flavor and theme', () => {
  const failing = audit(source.flavors).filter((r) => !r.ok);
  assert.deepEqual(failing, []);
});

test('v2 css only references declared v2 tokens', () => {
  for (const file of ['v2/components.css', 'v2/tailwind.css', 'v2/tokens.css']) {
    for (const name of referenced(read(file))) assert.ok(declared.has(name) || local(name), `${file}: ${name} undefined`);
  }
});

test('v2 is additive: v1 exports and token names are untouched, v2 names never collide', () => {
  for (const name of ['Footer', 'LegalPage', 'footerPages', 'pagePath']) assert.ok(name in v1, `v1 lost ${name}`);
  for (const name of declared) assert.ok(name.startsWith('--gk-') || name === 'color-scheme', `${name} is not gk-namespaced`);
  const components = read('v2/components.css');
  for (const cls of ['gk-footer', 'gk-legal']) assert.doesNotMatch(components, new RegExp(`\\.${cls}\\b`));
});

test('flavors export matches the source', () => {
  assert.deepEqual([...v2.flavorNames], Object.keys(source.flavors));
  assert.equal(v2.flavors.instrument.light.accent, source.flavors.instrument.light.accent);
});

test('Button maps variants and blocks clicks while loading', () => {
  assert.equal(renderToStaticMarkup(h(v2.Button, null, 'Save')), '<button type="button" class="gk-btn">Save</button>');
  const html = renderToStaticMarkup(h(v2.Button, { variant: 'primary', size: 'sm', loading: true }, 'Publish'));
  assert.match(html, /class="gk-btn gk-btn--primary gk-btn--sm"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /<span aria-hidden="true" class="gk-spinner"><\/span>Publish/);
});

test('Field wires label, hint and error to the control', () => {
  const html = renderToStaticMarkup(
    h(v2.Field, { label: 'Email', hint: 'Used for sign-in', error: 'Enter an email address' }, h(v2.Input, { id: 'email', type: 'email' })),
  );
  assert.match(html, /<label class="gk-label" for="email">Email<\/label>/);
  assert.match(html, /id="email"[^>]*aria-describedby="email-hint email-error"[^>]*aria-invalid="true"/);
  assert.match(html, /<p class="gk-field-error" id="email-error" aria-live="polite">Enter an email address<\/p>/);
});

test('Switch is a native checkbox with role=switch', () => {
  const html = renderToStaticMarkup(h(v2.Switch, { label: 'Show on hub', defaultChecked: true }));
  assert.match(html, /<input type="checkbox" role="switch" class="gk-switch" checked=""\/>/);
});

test('Alert, Badge and states pick roles and tones', () => {
  assert.match(renderToStaticMarkup(h(v2.Alert, { tone: 'danger', title: 'Save failed' }, 'x')), /^<div role="alert" aria-live="assertive" class="gk-alert gk-alert--danger">/);
  assert.match(renderToStaticMarkup(h(v2.Alert, null, 'x')), /^<div role="status" aria-live="polite" class="gk-alert">/);
  assert.equal(renderToStaticMarkup(h(v2.Badge, { tone: 'success' }, 'Live')), '<span class="gk-badge gk-badge--success">Live</span>');
  assert.match(renderToStaticMarkup(h(v2.ErrorState, { title: 'Could not load roles' })), /role="alert" class="gk-state gk-state--error"/);
  assert.match(renderToStaticMarkup(h(v2.EmptyState, { title: 'No apps yet' })), /<h2 class="gk-state__title">No apps yet<\/h2>/);
});

test('Tabs use roving tabindex and link to panels', () => {
  const html = renderToStaticMarkup(
    h(v2.Tabs, { tabs: [{ id: 'a', label: 'Edit' }, { id: 'b', label: 'Preview' }], value: 'b', onChange() {}, label: 'Mode', idPrefix: 'm' }),
  );
  assert.match(html, /role="tablist" aria-label="Mode"/);
  assert.match(html, /id="1-m-tab-a" aria-controls="1-m-panel-a" aria-selected="false" tabindex="-1"/);
  assert.match(html, /id="1-m-tab-b" aria-controls="1-m-panel-b" aria-selected="true" tabindex="0"/);
  assert.deepEqual(v2.tabPanelProps('m', 'a', 'b'), { role: 'tabpanel', id: '1-m-panel-a', 'aria-labelledby': '1-m-tab-a', hidden: true, tabIndex: 0 });
});

test('Dialog renders closed on the server with a labelled title', () => {
  const html = renderToStaticMarkup(h(v2.Dialog, { open: false, onClose() {}, title: 'Delete app?' }, 'x'));
  assert.match(html, /^<dialog class="gk-dialog" aria-labelledby="([^"]+)">.*<h2 class="gk-dialog__title" id="\1">Delete app\?<\/h2>/);
  assert.doesNotMatch(html, / open/);
  const zero = renderToStaticMarkup(h(v2.Dialog, { open: false, onClose() {}, title: 'Count', footer: 0 }, 0));
  assert.match(zero, /gk-dialog__body">0</);
  assert.match(zero, /gk-dialog__footer">0</);
});

test('loading Button is aria-disabled; Tabs keep one tabbable tab for unknown value', () => {
  const html = renderToStaticMarkup(h(v2.Button, { loading: true, type: 'submit' }, 'Save'));
  assert.match(html, /aria-disabled="true"/);
  const tabs = renderToStaticMarkup(
    h(v2.Tabs, { tabs: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], value: 'gone', onChange() {}, label: 'Mode', idPrefix: 'm' }),
  );
  assert.match(tabs, /id="1-m-tab-a"[^>]*tabindex="0"/);
  assert.match(tabs, /id="1-m-tab-b"[^>]*tabindex="-1"/);
  const toasts = renderToStaticMarkup(h(v2.ToastRegion, { toasts: [{ id: 1, message: 'Saved' }] }));
  assert.doesNotMatch(toasts, /aria-live/);
  assert.match(toasts, /role="status"/);
});

test('Field survives non-element children and zero/false hint-error', () => {
  const html = renderToStaticMarkup(h(v2.Field, { label: 'Note', hint: false, error: '' }, 'plain text'));
  assert.match(html, /<span class="gk-label">Note<\/span>plain text/);
  assert.doesNotMatch(html, /gk-hint|gk-field-error/);
  const zero = renderToStaticMarkup(h(v2.Field, { label: 'Count', error: 0 }, h(v2.Input, { id: 'c' })));
  assert.match(zero, /aria-invalid="true"/);
  assert.match(zero, /<p class="gk-field-error" id="c-error" aria-live="polite">0<\/p>/);
});

test('warning toast announces assertively like Alert', () => {
  const html = renderToStaticMarkup(h(v2.ToastRegion, { toasts: [{ id: 1, tone: 'warning', message: 'Careful' }] }));
  assert.match(html, /role="alert"/);
});

test('v2 css: border-box, coarse 16px fields, reduced motion, forced colors', () => {
  const css = read('v2/components.css');
  assert.match(css, /box-sizing: border-box/);
  assert.match(css, /font-size: max\(1rem, var\(--gk-text-base\)\)/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{[^}]*transition: none/);
  assert.match(css, /forced-colors: active/);
  assert.match(read('styles.css'), /box-sizing: border-box/);
});

test('Button keeps consumer aria state; zero children render in place; flavors frozen', () => {
  const html = renderToStaticMarkup(h(v2.Button, { 'aria-disabled': true, 'aria-busy': true }, 'x'));
  assert.match(html, /aria-disabled="true"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(renderToStaticMarkup(h(v2.Alert, { title: 0 }, 0)), /gk-alert__title">0<\/p>0</);
  const empty = renderToStaticMarkup(h(v2.EmptyState, { title: 't', icon: 0, actions: 0 }, 0));
  assert.match(empty, /gk-state__icon" aria-hidden="true">0</);
  assert.match(empty, /gk-state__body">0</);
  assert.match(empty, /gk-state__actions">0</);
  assert.ok(Object.isFrozen(v2.flavors) && Object.isFrozen(v2.flavors.instrument.light) && Object.isFrozen(v2.flavorNames));
  const frag = renderToStaticMarkup(h(v2.Field, { label: 'Email' }, h(Fragment, null, h(v2.Input, { id: 'e' }))));
  assert.match(frag, /<span class="gk-label">Email<\/span><input id="e"/);
});

test('round 5: loading submit cannot submit, spinner/skeleton a11y contract, duplicate tabs', () => {
  const btn = renderToStaticMarkup(h(v2.Button, { type: 'submit', loading: true }, 'Save'));
  assert.match(btn, /type="button"/);
  assert.match(renderToStaticMarkup(h(v2.Skeleton, { 'aria-hidden': false })), /aria-hidden="true"/);
  assert.match(renderToStaticMarkup(h(v2.Spinner, { label: '   ' })), /aria-hidden="true"/);
  assert.match(renderToStaticMarkup(h(v2.Spinner, { label: 'Loading', role: 'alert' })), /role="status"/);
  const tabs = renderToStaticMarkup(h(v2.Tabs, {
    tabs: [{ id: 'a', label: 'A' }, { id: 'a', label: 'A2' }, { id: 'b', label: 'B' }],
    value: 'a', onChange: () => {}, label: 'Sections', idPrefix: 'x',
  }));
  assert.equal(tabs.split('id="1-x-tab-a"').length - 1, 1);
  assert.doesNotMatch(tabs, /A2/);
  assert.equal(v1.pagePath('/%2e%2e/admin', 'privacy'), '/admin/privacy');
  assert.equal(v1.pagePath('/a b', 'privacy'), '/a%20b/privacy');
  const foot = renderToStaticMarkup(h(v1.Footer, {
    siteName: 'X', year: NaN, columns: null, socials: [{ label: 'Mail', href: 'mailto:a@b.co?cc=evil@x.co' }, { label: 'Bad', href: 42 }],
  }));
  assert.doesNotMatch(foot, /cc=evil|NaN/);
  assert.match(foot, /Mail/);
});

test('round 6: alert role unoverridable, tone/variant allowlists, toast guards, tab id encoding, pagePath encoded separators', () => {
  assert.match(renderToStaticMarkup(h(v2.Alert, { tone: 'danger', role: 'presentation' }, 'x')), /role="alert"/);
  assert.doesNotMatch(renderToStaticMarkup(h(v2.Alert, { tone: 'x y' }, 'x')), /gk-alert--/);
  assert.doesNotMatch(renderToStaticMarkup(h(v2.Badge, { tone: 'evil' }, 'x')), /gk-badge--/);
  assert.match(renderToStaticMarkup(h(v2.Button, { variant: 'evil', size: 'huge' }, 'x')), /class="gk-btn"/);
  assert.match(renderToStaticMarkup(h(v2.Spinner, { label: 42 })), /aria-hidden="true"/);
  const toasts = renderToStaticMarkup(h(v2.ToastRegion, {
    toasts: [{ id: 1, message: 'A' }, { id: 1, message: 'dup' }, null, { id: 2, tone: 'evil', message: 'B' }],
  }));
  assert.match(toasts, />A</);
  assert.doesNotMatch(toasts, /dup|gk-toast--evil/);
  assert.match(renderToStaticMarkup(h(v2.ToastRegion, { toasts: null })), /gk-toast-region/);
  const tabs = renderToStaticMarkup(h(v2.Tabs, {
    tabs: [{ id: 'a b', label: 'A' }], value: 'a b', onChange: () => {}, label: 'S', idPrefix: 'x:y',
  }));
  assert.match(tabs, /id="3-x%3Ay-tab-a%20b"/);
  assert.equal(v2.tabPanelProps('x:y', 'a b', 'a b').id, '3-x%3Ay-panel-a%20b');
  assert.equal(v2.tabPanelProps('x:y', 'a b', 'a b')['aria-labelledby'], '3-x%3Ay-tab-a%20b');
  assert.equal(v1.pagePath('/%2e%2e%2fadmin', 'privacy'), '/%2e%2e%252fadmin/privacy');
  assert.equal(v1.pagePath('/a%5cb', 'faq'), '/a%255cb/faq');
  assert.equal(v1.pagePath('/gspace', 'privacy'), '/gspace/privacy');
});

test('round 7: live regions unoverridable, footer row guards, tab/button guards, explicit light tokens', () => {
  assert.match(renderToStaticMarkup(h(v2.Alert, { tone: 'danger', 'aria-live': 'off' }, 'x')), /aria-live="assertive"/);
  assert.match(renderToStaticMarkup(h(v2.Spinner, { label: 'Loading', 'aria-live': 'off', tabIndex: 0 })), /aria-live="polite"/);
  assert.doesNotMatch(renderToStaticMarkup(h(v2.Spinner, { label: 'Loading', tabIndex: 0 })), /tabindex/);
  assert.doesNotMatch(renderToStaticMarkup(h(v2.Skeleton, { tabIndex: 0 })), /tabindex/);
  const states = renderToStaticMarkup(h(v2.EmptyState, { title: 'T', icon: '', actions: '' }, ''));
  assert.doesNotMatch(states, /gk-state__(icon|body|actions)/);
  const toasts = renderToStaticMarkup(h(v2.ToastRegion, { toasts: [{ id: 1, message: '' }, { id: 2, message: null }, { id: 3, message: 'Hi' }] }));
  assert.equal((toasts.match(/gk-toast"/g) ?? []).length, 1);
  const tabs = renderToStaticMarkup(h(v2.Tabs, {
    tabs: [{ id: '', label: 'X' }, { id: 5, label: 'Y' }, { id: 'a', label: '' }, { id: 'b', label: 'B' }],
    value: 'b', onChange: null, label: 'S', idPrefix: '',
  }));
  assert.match(tabs, /id="7-gk-tabs-tab-b"/);
  assert.doesNotMatch(tabs, />X<|>Y</);
  assert.match(renderToStaticMarkup(h(v2.Button, { type: 'submitx' }, 'x')), /type="button"/);
  const field = renderToStaticMarkup(h(v2.Field, { label: 'L', error: 'E' }, h(v2.Input, { id: 'a b' })));
  assert.doesNotMatch(field, /for="a b"|id="a b"/);
  assert.match(field, /aria-live="polite"/);
  const foot = renderToStaticMarkup(h(v1.Footer, {
    siteName: 'X',
    columns: [{ title: 'T', links: [null, { label: { x: 1 }, href: '/a' }, { label: 'Ok', href: '/ok' },
      { label: 'Cred', href: 'https://user:pass@evil.example/' }, { label: 'Enc', href: '/%2f%2fevil.example' }] }],
    socials: [null, { label: 'S', href: 'https://example.com' }],
  }));
  assert.match(foot, /href="\/ok"/);
  assert.doesNotMatch(foot, /user:pass|%2f%2fevil/);
  assert.match(foot, />Cred</);
  // Explicit light/system subtrees must exist and outrank dark ancestors.
  assert.match(tokens, /\[data-gk-theme="light"\] \[data-gk-flavor="margin"\]/);
  assert.match(tokens, /\[data-gk-flavor="margin"\]\[data-gk-theme="light"\]\[data-gk-theme="light"\]/);
  assert.match(tokens, /:root\[data-gk-theme="system"\]\[data-gk-theme="system"\]/);
  const css = read('v2/components.css');
  assert.match(css, /\.gk-dialog \{[^}]*overflow-y: auto/);
  assert.match(css, /\.gk-hint \{ margin: 0;/);
  assert.match(read('styles.css'), /prefers-reduced-motion: reduce/);
  assert.match(read('styles.css'), /max\(1\.5rem, env\(safe-area-inset-left/);
});

test('round 8: whitespace slots, alert tone/title, skeleton/spinner children, lone-surrogate tab ids', () => {
  const alert = renderToStaticMarkup(h(v2.Alert, { tone: 'neutral', title: ' ' }, 'body'));
  assert.doesNotMatch(alert, /gk-alert--neutral|gk-alert__title/);
  const skel = renderToStaticMarkup(h(v2.Skeleton, { role: 'button' }, h('a', { href: '/x' }, 'link')));
  assert.doesNotMatch(skel, /role="button"|<a /);
  const spin = renderToStaticMarkup(h(v2.Spinner, {}, h('button', null, 'x')));
  assert.doesNotMatch(spin, /<button/);
  const toast = renderToStaticMarkup(h(v2.ToastRegion, { toasts: [{ id: 1, message: '   ' }] }));
  assert.doesNotMatch(toast, /gk-toast"/);
  const tabs = renderToStaticMarkup(h(v2.Tabs, {
    tabs: [{ id: '\ud800', label: 'A' }, { id: 'b', label: '  ' }],
    value: '\ud800', onChange: () => {}, label: ' ', idPrefix: 'p',
  }));
  assert.match(tabs, /aria-label="Tabs"/);
  assert.equal((tabs.match(/role="tab"/g) || []).length, 1);
  assert.equal(v2.tabPanelProps('p', '\ud800', '\ud800')['aria-labelledby'],
    tabs.match(/id="([^"]+-tab-[^"]+)"/)[1]);
  const field = renderToStaticMarkup(h(v2.Field, { label: 'Name', hint: ' ', error: ' ' }, h(v2.Input, {})));
  assert.doesNotMatch(field, /gk-hint|gk-field-error|aria-invalid/);
});

test('round 9: boolean slots, aria-hidden editable/name, toast region bound', () => {
  const tabs = renderToStaticMarkup(h(v2.Tabs, {
    tabs: [{ id: 'a', label: true }, { id: 'b', label: 'B' }],
    value: 'b', onChange: () => {}, label: 'T', idPrefix: 'p',
  }));
  assert.equal((tabs.match(/role="tab"/g) || []).length, 1);
  const toast = renderToStaticMarkup(h(v2.ToastRegion, { toasts: [{ id: 1, message: true }] }));
  assert.doesNotMatch(toast, /gk-toast"/);
  const dialog = renderToStaticMarkup(h(v2.Dialog, { open: false, onClose: () => {}, title: true }, true));
  assert.match(dialog, /gk-dialog__title"[^>]*>Dialog</);
  assert.doesNotMatch(dialog, /gk-dialog__body/);
  const state = renderToStaticMarkup(h(v2.EmptyState, { title: true }, 'body'));
  assert.doesNotMatch(state, /gk-state__title/);
  const alert = renderToStaticMarkup(h(v2.Alert, { title: true }, 'body'));
  assert.doesNotMatch(alert, /gk-alert__title/);
  const skel = renderToStaticMarkup(h(v2.Skeleton, { contentEditable: true, 'aria-label': 'x' }));
  assert.doesNotMatch(skel, /contentEditable|aria-label/);
  const spin = renderToStaticMarkup(h(v2.Spinner, { contentEditable: true, 'aria-label': 'x' }));
  assert.doesNotMatch(spin, /contentEditable|aria-label/);
  const field = renderToStaticMarkup(h(v2.Field, { label: true }, h(v2.Input, { 'aria-label': 'Name' })));
  assert.doesNotMatch(field, /gk-label/);
  assert.match(field, /aria-label="Name"/);
  const check = renderToStaticMarkup(h(v2.Checkbox, { label: true, 'aria-label': 'Agree' }));
  assert.doesNotMatch(check, /<span>/);
  assert.match(read('v2/components.css'), /\.gk-toast-region \{[^}]*max-block-size:[^}]*overflow-y: auto;/);
});

test('round 10: tab ids cannot collide across prefixes, Field describedby deduped', () => {
  const a = v2.tabPanelProps('a-tab-b', 'c', 'c');
  const b = v2.tabPanelProps('a', 'b-tab-c', 'b-tab-c');
  assert.notEqual(a.id, b.id);
  assert.notEqual(a['aria-labelledby'], b['aria-labelledby']);
  const tabs = renderToStaticMarkup(h(v2.Tabs, { tabs: [{ id: 'c', label: 'C' }], value: 'c', onChange: () => {}, label: 'T', idPrefix: 'a-tab-b' }));
  assert.match(tabs, new RegExp(`aria-controls="${a.id}"`));
  const field = renderToStaticMarkup(h(v2.Field, { label: 'Name', hint: 'Hint' },
    h(v2.Input, { id: 'n', 'aria-describedby': 'n-hint  ext n-hint' })));
  assert.match(field, /aria-describedby="n-hint ext"/);
});

test('round 12: lone-surrogate tab ids stay injective, Field/Dialog guards', () => {
  assert.notEqual(v2.tabPanelProps('p', 'x\uD800', '').id, v2.tabPanelProps('p', 'x\uFFFD', '').id);
  assert.notEqual(v2.tabPanelProps('a\uD800', 'x', '').id, v2.tabPanelProps('a\uFFFD', 'x', '').id);
  const field = renderToStaticMarkup(h(v2.Field, { label: 'Name', error: 'Bad' }, h('div', null, 'hi')));
  assert.doesNotMatch(field, /<label|aria-invalid/);
  assert.match(field, /gk-label/);
  const dialog = renderToStaticMarkup(h(v2.Dialog, { open: false, onClose: 'nope', title: 'T' }, 'body'));
  assert.match(dialog, /gk-dialog/);
  const spin = renderToStaticMarkup(h(v2.Spinner, { label: 'x'.repeat(500) }));
  assert.ok(spin.length < 400);
});

test('round 14: aria-hidden raw HTML dropped, hidden input unwired', () => {
  const skel = renderToStaticMarkup(h(v2.Skeleton, { dangerouslySetInnerHTML: { __html: '<button>x</button>' } }));
  assert.doesNotMatch(skel, /<button>/);
  const spin = renderToStaticMarkup(h(v2.Spinner, { dangerouslySetInnerHTML: { __html: '<a href="/x">y</a>' } }));
  assert.doesNotMatch(spin, /<a /);
  const field = renderToStaticMarkup(h(v2.Field, { label: 'Token' }, h('input', { type: 'hidden', name: 't' })));
  assert.doesNotMatch(field, /<label/);
});

test('round 15: spinner bidi label stripped/decorative, toast pointer-events + dvw + print css', () => {
  const spin = renderToStaticMarkup(h(v2.Spinner, { label: 'Load\u202eing' }));
  assert.doesNotMatch(spin, /\u202e/);
  assert.match(spin, /Loading/);
  const bare = renderToStaticMarkup(h(v2.Spinner, { label: '\u202e\u2066' }));
  assert.match(bare, /aria-hidden="true"/);
  const css = read('v2/components.css');
  assert.match(css, /\.gk-toast-region \{[^}]*pointer-events: none/);
  assert.match(css, /\.gk-toast \{\s*pointer-events: auto/);
  assert.ok(!css.includes('100vw'), 'dialog/toast width uses dvw');
  assert.match(css, /@media print/);
});

test('round 16: invisible-only labels/titles/messages are blank, not empty live regions', () => {
  const spin = renderToStaticMarkup(h(v2.Spinner, { label: '\u200b\u2060' }));
  assert.match(spin, /aria-hidden="true"/);
  const toast = renderToStaticMarkup(h(v2.ToastRegion, { toasts: [{ id: 1, message: '\u200b' }] }));
  assert.doesNotMatch(toast, /role="status"/);
  const dialog = renderToStaticMarkup(h(v2.Dialog, { open: false, onClose: () => {}, title: '\u200b' }));
  assert.match(dialog, />Dialog</);
  const field = renderToStaticMarkup(h(v2.Field, { label: '\u200b' }, h('input', { 'aria-label': 'Token' })));
  assert.doesNotMatch(field, /<label/);
  const tabs = renderToStaticMarkup(h(v2.Tabs, {
    tabs: [{ id: 'a', label: '\u200b' }, { id: 'b', label: 'B' }],
    value: 'b', onChange: () => {}, label: '\u200b', idPrefix: 'x',
  }));
  assert.match(tabs, /aria-label="Tabs"/);
  assert.doesNotMatch(tabs, /role="tab"[^>]*>\u200b</);
});

test('SkipLink: fragment-only href, junk falls back, blank label defaults', () => {
  assert.match(renderToStaticMarkup(h(v2.SkipLink, {})), /href="#main"[^>]*>Skip to content</);
  assert.match(renderToStaticMarkup(h(v2.SkipLink, { href: '#apps', label: 'Skip to apps' })), /href="#apps"[^>]*>Skip to apps</);
  assert.match(renderToStaticMarkup(h(v2.SkipLink, { href: 'https://evil.example', label: '  ' })), /href="#main"[^>]*>Skip to content</);
  assert.match(renderToStaticMarkup(h(v2.SkipLink, { href: 'javascript:alert(1)' })), /href="#main"/);
});

test('round 24: gk-dock + gk-scroll-row phone chrome', () => {
  const css = read('v2/components.css');
  assert.match(css, /\.gk-dock \{[^}]*position: fixed;[^}]*safe-area-inset-bottom/);
  assert.match(css, /\.gk-scroll-row \{[^}]*flex-wrap: nowrap; overflow-x: auto;/);
  assert.match(css, /prefers-reduced-motion: no-preference[\s\S]*?\.gk-dock/);
  assert.match(css, /@media print \{ \.gk-dock \{ display: none !important; \} \}/);
});

test('round 25: gk-dock--floating tablet pill + landscape compact', () => {
  const css = read('v2/components.css');
  assert.match(css, /\.gk-dock--floating \{[^}]*left: 50%; transform: translateX\(-50%\)/);
  assert.match(css, /max-height: 500px/);
  assert.match(css, /@media print \{ \.gk-dock--floating \{ display: none !important; \} \}/);
});

test('round 26: 12 gk-theme accent classes', () => {
  const css = read('v2/components.css');
  assert.equal((css.match(/\.gk-theme-(mint|ocean|violet|rose|amber|lime|teal|indigo|peach|sky|grape|mono) \{/g) || []).length, 12);
});

test('round 27: font/cursor/motion utilities', () => {
  const css = read('v2/components.css');
  for (const cls of ['gk-font-serif','gk-font-mono','gk-font-rounded','gk-cursor-crosshair','gk-motion-crazy','gk-motion-off'])
    assert.ok(css.includes('.' + cls), cls);
  assert.match(css, /update: slow/);
});

test('round 28: dock/scroll-row responsive occlusion + overflow', () => {
  const css = read('v2/components.css');
  for (const k of ['safe-area-inset-left', '.gk-dock--floating { max-inline-size: calc(100dvw', 'text-overflow: ellipsis', '.gk-scroll-row { overscroll-behavior-x: contain', 'max-height: 500px) and (pointer: coarse)'])
    assert.ok(css.includes(k), k);
});

test('round 29: dock hidden state + topbar actions one line', () => {
  const css = read('v2/components.css');
  for (const k of ['.gk-dock--hidden', 'visibility: hidden; pointer-events: none', '.gk-topbar-actions', 'overscroll-behavior-x: contain'])
    assert.ok(css.includes(k), k);
  assert.match(css, /prefers-reduced-motion: reduce\) \{[^}]*\.gk-dock \{ transition: none/);
});

test('round 30: topbar/tabs/field/card/table responsive shrink+scroll', () => {
  const css = read('v2/components.css');
  for (const k of ['.gk-topbar > * { min-inline-size: 0; }', '.gk-tab { flex: 0 0 auto; }',
    '.gk-field { grid-template-columns: minmax(0, 1fr); }', '.gk-card__footer { flex-wrap: wrap; }',
    '.gk-table td { overflow-wrap: anywhere; }'])
    assert.ok(css.includes(k), k);
  const v1 = read('styles.css');
  assert.match(v1, /\.gk-footer__brand, \.gk-footer__column \{ min-inline-size: 0; \}/);
});

test('round 31: aria helpers exported from v2 entry', () => {
  assert.equal(typeof v2.isBlankText, 'function');
  assert.equal(v2.isBlankText('​'), true);
  assert.equal(v2.isBlankText('x'), false);
  assert.equal(v2.tabDomId('a', 'tab', 'b c'), v2.tabPanelProps('a', 'b c', 'b c')['aria-labelledby']);
  assert.notEqual(v2.encodeId('x\uD800'), v2.encodeId('x\uFFFD'));
});
test('round 32: colour themes carry dark on-accent + darker hover', () => {
  const css = readFileSync(new URL('../src/v2/components.css', import.meta.url), 'utf8');
  assert.equal((css.match(/--gk-color-on-accent: #111827/g) || []).length, 12);
  assert.equal((css.match(/--gk-color-accent-hover: color-mix/g) || []).length, 12);
});

test('round 33: device contract phone/tablet/laptop + hide utilities', () => {
  assert.deepEqual(v2.gkBreakpoints, { sm: 640, md: 768, lg: 1024, xl: 1280 });
  assert.ok(Object.isFrozen(v2.gkBreakpoints));
  assert.equal(v2.gkDeviceForWidth(360), 'phone');
  assert.equal(v2.gkDeviceForWidth(639), 'phone');
  assert.equal(v2.gkDeviceForWidth(640), 'tablet');
  assert.equal(v2.gkDeviceForWidth(1023), 'tablet');
  assert.equal(v2.gkDeviceForWidth(1024), 'laptop');
  assert.equal(v2.gkDeviceForWidth(1440), 'laptop');
  for (const junk of [NaN, -1, Infinity, '800', null, undefined]) assert.equal(v2.gkDeviceForWidth(junk), 'phone');
  assert.equal(v2.gkMediaQuery('phone'), '(width < 40rem)');
  assert.equal(v2.gkMediaQuery('tablet'), '(40rem <= width < 64rem)');
  assert.equal(v2.gkMediaQuery('laptop'), '(width >= 64rem)');
  assert.equal(v2.gkMediaQuery('junk'), v2.gkMediaQuery('phone'));
  const css = readFileSync(new URL('../src/v2/components.css', import.meta.url), 'utf8');
  for (const k of ['@media (width < 40rem) { .gk-hide-phone',
    '@media (40rem <= width < 64rem) { .gk-hide-tablet',
    '@media (width >= 64rem) { .gk-hide-laptop']) assert.ok(css.includes(k), k);
});
