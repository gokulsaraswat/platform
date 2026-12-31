import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = read('tokens.css');
const tailwind = read('tailwind.css');
const styles = read('styles.css');

const block = (css, selector) => {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `missing ${selector} block`);
  return css.slice(start, css.indexOf('\n}', start));
};
const declared = (css) => new Set([...css.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]));
const referenced = (css) => new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));

const root = declared(block(tokens, ':root'));
const dark = declared(block(tokens, '.dark'));
const external = new Set(['--font-geist-sans', '--font-geist-mono']);

test('every dark override exists in :root', () => {
  for (const name of dark) assert.ok(root.has(name), `${name} only in .dark`);
});

test('every :root color has a dark value', () => {
  const themeIndependent = /^--(radius|font|text|shadow|motion)/;
  for (const name of root) if (!themeIndependent.test(name)) assert.ok(dark.has(name), `${name} missing in .dark`);
});

test('tokens.css only references declared or app-provided vars', () => {
  for (const name of referenced(tokens)) assert.ok(root.has(name) || external.has(name), `${name} undefined`);
});

test('tailwind.css maps only declared tokens', () => {
  for (const name of referenced(tailwind)) assert.ok(root.has(name), `${name} not in tokens.css`);
});

test('styles.css uses only declared tokens', () => {
  for (const name of referenced(styles)) assert.ok(root.has(name), `${name} not in tokens.css`);
});

test('v1 tokens declare color-scheme and AA focus/input/muted values', () => {
  assert.match(block(tokens, ':root'), /color-scheme: light/);
  assert.match(block(tokens, '.dark'), /color-scheme: dark/);
  const light = block(tokens, ':root');
  assert.match(light, /--ring: oklch\(0\.62 0 0\)/);
  assert.match(light, /--input: oklch\(0\.62 0 0\)/);
  assert.match(light, /--muted-foreground: oklch\(0\.53 0 0\)/);
  assert.match(styles, /pointer: coarse[\s\S]*min-block-size: 2\.75rem/);
  assert.match(styles, /forced-colors: active/);
});

test('round 12: chart series meet 3:1 graphical contrast on the background', () => {
  const lum = (L, C, H) => {
    const h = (H * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return 0.2126 * (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
      + 0.7152 * (-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
      + 0.0722 * (-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  };
  const ratio = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  for (const [selector, bg] of [[':root', lum(1, 0, 0)], ['.dark', lum(0.145, 0, 0)]]) {
    const css = block(tokens, selector);
    for (let i = 1; i <= 5; i++) {
      const m = new RegExp(`--chart-${i}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`).exec(css);
      assert.ok(m, `${selector} --chart-${i}`);
      assert.ok(ratio(lum(Number(m[1]), Number(m[2]), Number(m[3])), bg) >= 3,
        `${selector} --chart-${i} below 3:1`);
    }
  }
});
