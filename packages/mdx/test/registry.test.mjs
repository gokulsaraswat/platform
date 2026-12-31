import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mdxComponents, mdxComponentNames, isAllowlistedMdxComponent, validateMdxProps, validateMdxComponent, searchMdxComponents, orderMdxComponents } from '../dist/index.js';

test('registry has the 18 InkForge palette components', () => {
  assert.equal(mdxComponents.length, 18);
  for (const name of ['Callout', 'YouTube', 'Calculator', 'Accordion', 'Steps', 'Badge', 'Progress', 'Timeline'])
    assert.ok(isAllowlistedMdxComponent(name), name);
  assert.equal(isAllowlistedMdxComponent('Evil'), false);
  assert.equal(new Set(mdxComponentNames).size, 18);
});

test('every component has snippet + chatbot hint', () => {
  for (const c of mdxComponents) {
    assert.match(c.snippet, new RegExp(`<${c.name}[\\s/>]`));
    assert.ok(c.chatbotHint.length > 0);
  }
});

test('prop validation: required, enum, unknown', () => {
  assert.deepEqual(validateMdxProps('YouTube', { id: 'dQw4w9WgXcQ' }), []);
  assert.match(validateMdxProps('YouTube', {})[0], /requires prop "id"/);
  assert.match(validateMdxProps('Callout', { type: 'loud' })[0], /must be one of/);
  assert.match(validateMdxProps('Evil', {})[0], /not an allowlisted/);
});

import { mdxLegacyAliases, getMdxChatbotHint } from '../dist/index.js';

test('legacy aliases map to registry names (or plain Markdown)', () => {
  assert.deepEqual(mdxLegacyAliases.map((a) => a.alias), ['Code', 'Video', 'DataTable']);
  for (const a of mdxLegacyAliases)
    if (a.registryName) assert.ok(isAllowlistedMdxComponent(a.registryName), a.alias);
  assert.match(getMdxChatbotHint('Quiz'), /Quiz/);
  assert.equal(getMdxChatbotHint('Video'), getMdxChatbotHint('YouTube'));
  assert.equal(getMdxChatbotHint('Evil'), undefined);
});

test('prop validation: unknown, url, range, date, chart, quiz answer', () => {
  assert.match(validateMdxProps('Chart', { data: 'Java:80', unit: 'ms' })[0], /unknown prop "unit"/);
  assert.match(validateMdxProps('Image', { src: 'http://x/y.png', alt: 'y' })[0], /https URL/);
  assert.match(validateMdxProps('Progress', { value: '140' })[0], /0 to 100/);
  assert.deepEqual(validateMdxProps('Progress', { value: '40' }), []);
  assert.match(validateMdxProps('Calendar', { date: '15-01-2027' })[0], /ISO date/);
  assert.match(validateMdxProps('Chart', { data: 'Java-eighty' })[0], /Label:value/);
  assert.deepEqual(validateMdxProps('Chart', { type: 'bar', data: 'Java:80,Spring:90' }), []);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'a|b', answer: 'c' })[0], /one of the pipe-separated/);
  assert.deepEqual(validateMdxProps('Quiz', { question: 'q', options: 'a|b', answer: 'b' }), []);
  assert.match(validateMdxProps('YouTube', { id: 'not a video id!' })[0], /video id/);
});

test('every registry snippet validates clean', () => {
  for (const c of mdxComponents) {
    const props = {};
    for (const m of c.snippet.matchAll(/(\w+)="([^"]*)"/g)) props[m[1]] = m[2];
    assert.deepEqual(validateMdxProps(c.name, props), [], c.name);
  }
});

test('prop validation: real dates, embed hosts, quiz shape, strict progress', () => {
  assert.match(validateMdxProps('Calendar', { date: '2027-02-30' })[0], /real ISO date/);
  assert.deepEqual(validateMdxProps('Calendar', { date: '2027-02-28' }), []);
  assert.match(validateMdxProps('Spotify', { url: 'https://evil.example/track/1' }).join(' '), /open\.spotify\.com/);
  assert.match(validateMdxProps('Tweet', { url: 'https://evil.example/status/1' }).join(' '), /x\.com/);
  assert.match(validateMdxProps('CodePen', { url: 'https://evil.example/pen/x' }).join(' '), /codepen\.io/);
  assert.match(validateMdxProps('Quiz', { question: 'q', answer: 'a' })[0], /requires prop "options"/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'only', answer: 'only' })[0], /at least two/);
  assert.match(validateMdxProps('Progress', { value: '0x10' })[0], /0 to 100/);
});

test('prop validation: embed shapes match both renderers, urls are real https', () => {
  assert.deepEqual(validateMdxProps('Spotify', { url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' }), []);
  assert.match(validateMdxProps('Spotify', { url: 'https://open.spotify.com/' })[0], /track\/album/);
  assert.match(validateMdxProps('Tweet', { url: 'https://x.com/home' })[0], /status URL/);
  assert.deepEqual(validateMdxProps('Tweet', { url: 'https://twitter.com/a/status/123' }), []);
  assert.match(validateMdxProps('CodePen', { url: 'https://codepen.io/' })[0], /pen URL/);
  assert.match(validateMdxProps('Image', { src: 'https://', alt: 'x' })[0], /https URL/);
  assert.match(validateMdxProps('Image', { src: 'https://user:pass@example.com/x.png', alt: 'x' })[0], /https URL/);
  assert.match(validateMdxProps('Image', { src: 'https://example.com/a b.png', alt: 'x' })[0], /https URL/);
});

test('prop validation: chart renderer parse, duplicate labels/options, blank required', () => {
  assert.deepEqual(validateMdxProps('Chart', { data: 'Java: 80,Time 10:30:5,Loss:-2.5' }), []);
  assert.match(validateMdxProps('Chart', { data: 'Java:80,Java:90' })[0], /unique Label:value/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'a|a', answer: 'a' })[0], /must not repeat/);
  assert.match(validateMdxProps('Badge', { label: '   ' })[0], /requires prop "label"/);
  assert.match(validateMdxProps('Image', { src: 'https://example.com/x.png', alt: ' ' })[0], /requires prop "alt"/);
});

test('registry is frozen and legacy Code has a chatbot hint', async () => {
  const { mdxComponents: comps, mdxComponentNames: names, mdxLegacyAliases: aliases } = await import('../dist/index.js');
  assert.ok(Object.isFrozen(comps) && Object.isFrozen(comps[0]) && Object.isFrozen(comps[0].props));
  assert.ok(Object.isFrozen(names) && Object.isFrozen(aliases));
  assert.throws(() => comps.push({ name: 'Evil' }), TypeError);
  assert.match(getMdxChatbotHint('Code'), /Code block/);
});

test('component validation: children shape (empty body / dropped body / table)', () => {
  assert.deepEqual(validateMdxComponent('Steps', { title: 'How' }, 'First\nSecond'), []);
  assert.match(validateMdxComponent('Steps', {}, '  ')[0], /requires one entry per line/);
  assert.match(validateMdxComponent('Callout', { type: 'tip' }, '')[0], /requires Markdown children/);
  assert.match(validateMdxComponent('YouTube', { id: 'dQw4w9WgXcQ' }, 'lost text')[0], /takes no children/);
  assert.deepEqual(validateMdxComponent('Calendar', { date: '2027-01-15' }), []);
  assert.match(validateMdxComponent('Table', {}, 'not a table')[0], /Markdown table/);
  assert.deepEqual(validateMdxComponent('Table', {}, '| A | B |\n| --- | --- |\n| 1 | 2 |'), []);
  assert.match(validateMdxComponent('Evil', {}, 'x')[0], /not an allowlisted/);
});

test('component validation round 4: null props, empty quiz option, real table, empty calendar, accordion title', () => {
  assert.match(validateMdxProps('Callout', null)[0], /props must be an object/);
  assert.match(validateMdxProps('YouTube', ['x'])[0], /props must be an object/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'a||b', answer: 'a' })[0], /empty option/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'a|b|', answer: 'a' })[0], /empty option/);
  assert.match(validateMdxProps('Image', { src: 'https://.example.com/x.png', alt: 'x' })[0], /https URL/);
  assert.match(validateMdxProps('Accordion', {})[0], /requires prop "title"/);
  assert.match(validateMdxComponent('Table', {}, '---')[0], /Markdown table/);
  assert.match(validateMdxComponent('Table', {}, 'Heading\n---')[0], /Markdown table/);
  assert.match(validateMdxComponent('Table', {}, '| A | B | C |\n| --- |\n| 1 | 2 |')[0], /Markdown table/);
  assert.deepEqual(validateMdxComponent('Table', {}, 'A | B\n--- | ---\n1 | 2'), []);
  assert.match(validateMdxComponent('Calendar', {}, '')[0], /requires a date/);
  assert.deepEqual(validateMdxComponent('Calendar', {}, 'Details only'), []);
});

test('round 5: GFM single-hyphen table separator validates', () => {
  assert.deepEqual(validateMdxComponent('Table', {}, '| A | B |\n| - | -: |\n| 1 | 2 |'), []);
  assert.match(validateMdxComponent('Table', {}, '| A | B |\n| - |\n| 1 | 2 |')[0], /Markdown table/);
});

test('round 7: chart magnitude, spotify locale prefix, progress forms, fenced table', () => {
  assert.match(validateMdxProps('Chart', { data: `A:${'9'.repeat(400)}` })[0], /Label:value/);
  assert.deepEqual(validateMdxProps('Chart', { data: 'A:1000000000000' }), []);
  assert.deepEqual(validateMdxProps('Spotify', { url: 'https://open.spotify.com/intl-en/track/4uLU6hMCjMI75M1A2tKUQC' }), []);
  for (const value of ['+40', '.5', '40.']) assert.deepEqual(validateMdxProps('Progress', { value }), [], value);
  assert.match(validateMdxComponent('Table', {}, '```\n| A | B |\n| - | - |\n```')[0], /Markdown table/);
  assert.deepEqual(validateMdxComponent('Table', {}, '```\ncode\n```\n\n| A | B |\n| - | - |\n| 1 | 2 |'), []);
});

test('round 8: table fence/blank-line shapes, private image host, count/length caps', () => {
  assert.match(validateMdxComponent('Table', {}, '| A | B |\n\n| - | - |')[0], /Markdown table/);
  assert.match(validateMdxComponent('Table', {}, '   ```\n| A | B |\n| - | - |\n   ```')[0], /Markdown table/);
  assert.match(validateMdxComponent('Table', {}, '```\n| A | B |\n| - | - |')[0], /Markdown table/);
  assert.match(validateMdxComponent('Table', {}, '````\n```\n| A | B |\n| - | - |\n```\n````')[0], /Markdown table/);
  assert.deepEqual(validateMdxComponent('Table', {}, '````\ncode\n````\n| A | B |\n| - | - |'), []);
  assert.match(validateMdxProps('Image', { src: 'https://127.0.0.1/x.png', alt: 'x' })[0], /https URL/);
  assert.match(validateMdxProps('Image', { src: 'https://x.localhost/x.png', alt: 'x' })[0], /https URL/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: Array.from({ length: 13 }, (_, i) => 'o' + i).join('|'), answer: 'o1' })[0], /at most twelve/);
  assert.match(validateMdxProps('Chart', { data: Array.from({ length: 51 }, (_, i) => 'L' + i + ':1').join(',') })[0], /Label:value/);
  assert.match(validateMdxProps('Badge', { label: 'x'.repeat(201) })[0], /at most 200/);
  assert.match(validateMdxComponent('Steps', {}, 'x\n'.repeat(101))[0], /at most 100/);
});

test('round 9: structured-prop/children caps, echoed identifier cap', () => {
  assert.match(validateMdxProps('Image', { src: 'https://example.com/' + 'a'.repeat(2048) + '.png', alt: 'x' })[0], /https URL/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'a'.repeat(201) + '|b', answer: 'b' })[0], /at most 200/);
  assert.match(validateMdxProps('Quiz', { question: 'q', options: 'a|b', answer: 'a'.repeat(201) })[0], /at most 200/);
  assert.match(validateMdxProps('Chart', { data: 'A:1,' + 'B:2,'.repeat(2000) })[0], /at most 5000/);
  assert.match(validateMdxComponent('Steps', {}, 'x'.repeat(50001))[0], /at most 50000/);
  assert.ok(validateMdxProps('Badge', { label: 'x', ['k'.repeat(5000)]: 'y' })[0].length < 120);
  assert.ok(validateMdxProps('Evil' + 'x'.repeat(5000), {})[0].length < 120);
});

test('round 10: fence info string, escaped-backslash pipe, bidi labels, error cap', () => {
  assert.match(validateMdxComponent('Table', {}, '```\n|a|b|\n|-|-|\n```js\n|x|y|\n|-|-|\n```')[0], /Markdown table/);
  assert.deepEqual(validateMdxComponent('Table', {}, '| a \\\\| b | c |\n|-|-|-|'), []);
  assert.match(validateMdxProps('Badge', { label: 'Safe\u202egnp.exe' })[0], /bidi/);
  const many = validateMdxProps('Badge', { label: 'x', ...Object.fromEntries(Array.from({ length: 5000 }, (_, i) => ['x' + i, 'v'])) });
  assert.ok(many.length <= 22, String(many.length));
  assert.match(many.at(-1), /more unknown props/);
  assert.match(validateMdxComponent('Steps', {}, ' '.repeat(50001) + 'x')[0], /at most 50000/);
});

test('round 11: embed id caps, tilde-fence info, line caps, empty table header', () => {
  assert.ok(validateMdxProps('Tweet', { url: `https://x.com/${'u'.repeat(16)}/status/123` }).length);
  assert.ok(validateMdxProps('Tweet', { url: `https://x.com/user/status/${'1'.repeat(26)}` }).length);
  assert.ok(validateMdxProps('Spotify', { url: `https://open.spotify.com/track/${'a'.repeat(65)}` }).length);
  assert.ok(validateMdxProps('CodePen', { url: `https://codepen.io/${'u'.repeat(65)}/pen/AbCdEf` }).length);
  assert.deepEqual(validateMdxProps('Tweet', { url: 'https://x.com/user/status/1234567890' }), []);
  const fenced = '~~~md\n| A | B |\n| --- | --- |\n~~~js\n| 1 | 2 |\n~~~\n';
  assert.ok(validateMdxComponent('Table', {}, fenced).length);
  assert.ok(validateMdxComponent('Steps', {}, 'x'.repeat(501)).length);
  assert.ok(validateMdxComponent('Table', {}, '|  |  |\n| --- | --- |\n| 1 | 2 |').length);
});

test('round 12: internal image hosts, bidi children, table code-span pipes', () => {
  assert.ok(validateMdxProps('Image', { src: 'https://foo.internal/x.png', alt: 'x' }).length);
  assert.ok(validateMdxProps('Image', { src: 'https://192.0.2.1/x.png', alt: 'x' }).length);
  assert.ok(validateMdxComponent('Steps', {}, 'Safe\u202eevil\nnext').length);
  assert.deepEqual(validateMdxComponent('Table', {}, '| `a|b` | c |\n| --- | --- |\n| 1 | 2 |'), []);
  assert.deepEqual(validateMdxComponent('Table', {}, '```a`b\n| A | B |\n| --- | --- |\n| 1 | 2 |'), []);
  assert.ok(validateMdxComponent('Table', {}, '    | A | B |\n    | --- | --- |\n    | 1 | 2 |').length);
});

test('round 13: Chart/Progress exponent and trailing-dot values render via Number()', () => {
  assert.deepEqual(validateMdxProps('Chart', { data: 'A:5.,B:1e3,C:.5,D:+3' }), []);
  assert.deepEqual(validateMdxProps('Progress', { value: '1e2' }), []);
  assert.ok(validateMdxProps('Chart', { data: 'A:1e999' }).length);
});

test('round 14: intranet image hosts rejected, null-prototype name reports', () => {
  assert.ok(validateMdxProps('Image', { src: 'https://router.lan/x.png', alt: 'x' }).length);
  assert.ok(validateMdxProps('Image', { src: 'https://nas.home.arpa/x.png', alt: 'x' }).length);
  assert.match(validateMdxProps(Object.create(null), {})[0], /not an allowlisted/);
});

test('round 15: mermaid init/script-click rejected, https click and dead image hosts', () => {
  assert.ok(validateMdxComponent('Mermaid', {}, '%%{init: {"securityLevel":"loose"}}%%\ngraph TD\n A-->B').length);
  assert.ok(validateMdxComponent('Mermaid', {}, 'graph TD\n A-->B\n click A href "javascript:alert(1)"').length);
  assert.ok(validateMdxComponent('Mermaid', {}, 'graph TD\n A-->B\n click A call evil()').length);
  assert.deepEqual(validateMdxComponent('Mermaid', {}, 'graph TD\n A-->B\n click A href "https://example.com"'), []);
  assert.ok(validateMdxProps('Image', { src: `https://${'a'.repeat(64)}.example/x.png`, alt: 'x' }).length);
  assert.ok(validateMdxProps('Image', { src: 'https://example.com:0/x.png', alt: 'x' }).length);
});

test('round 16: mermaid initialize/frontmatter/direct-click, invisible text, reserved image host', () => {
  assert.ok(validateMdxComponent('Mermaid', {}, '%%{initialize: {"securityLevel":"loose"}}%%\ngraph TD\n A-->B').length);
  assert.ok(validateMdxComponent('Mermaid', {}, '---\nconfig:\n  securityLevel: loose\n---\ngraph TD\n A-->B').length);
  assert.ok(validateMdxComponent('Mermaid', {}, 'graph TD\n A-->B\n click A "javascript:alert(1)"').length);
  assert.ok(validateMdxComponent('Mermaid', {}, "graph TD\n A-->B\n click A href 'javascript:alert(1)'").length);
  assert.deepEqual(validateMdxComponent('Mermaid', {}, 'graph TD\n A-->B\n click A href "https://example.com"'), []);
  assert.ok(validateMdxProps('Badge', { label: '\u200b' }).length);
  assert.ok(validateMdxProps('Image', { src: 'https://foo.onion/x.png', alt: 'x' }).length);
  assert.ok(validateMdxComponent('Steps', {}, '\u200b').length);
  assert.ok(validateMdxProps('Quiz', { question: 'Q?', options: 'a|\u200b', answer: 'a' }).length);
});

test('round 17: public IPv6 image ok, special-use/254-char image hosts rejected', () => {
  assert.deepEqual(validateMdxProps('Image', { src: 'https://[2606:4700:4700::1111]/x.png', alt: 'x' }), []);
  for (const src of ['https://[2001:100::1]/x.png', 'https://[5f00::1]/x.png',
      `https://${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}/x.png`])
    assert.ok(validateMdxProps('Image', { src, alt: 'x' }).length, src);
});

test('palette search/order helpers (editor=platform=portfolio parity)', () => {
  assert.equal(searchMdxComponents('').length, 18);
  assert.equal(searchMdxComponents('tabs')[0].name, 'Tabs');
  assert.deepEqual(searchMdxComponents('tab panel').map((c) => c.name), ['Tabs']);
  assert.ok(searchMdxComponents('video').some((c) => c.name === 'YouTube'));
  assert.deepEqual(searchMdxComponents('no-such-thing'), []);
  assert.deepEqual(searchMdxComponents(null).length, 18);
  const ordered = orderMdxComponents({ hidden: ['Badge', 'Evil'], favourites: ['Quiz', 'Quiz'], recents: ['Chart', 'Quiz'] });
  assert.deepEqual(ordered.slice(0, 2).map((c) => c.name), ['Quiz', 'Chart']);
  assert.equal(ordered.length, 17);
  assert.ok(!ordered.some((c) => c.name === 'Badge'));
  assert.equal(orderMdxComponents({ hidden: 'Badge' }).length, 18); // junk options never throw/hide
  assert.equal(orderMdxComponents().length, 18);
});

import { extractMdxComponents, validateMdxDocument, mdxToPlainText, mdxReadingStats, mdxOutline, mdxComponentInventory, mdxLinkInventory, mdxUnusedComponentNames } from '../dist/index.js';

test('document helpers: extract, validate, plain text (publish + chatbot chain)', () => {
  const doc = '# Hi\n\n<Callout type="tip" title="Tip">\nRead **this**.\n</Callout>\n\n<Quiz question="Pick?" options="a|b" answer="b" />\n\n```mdx\n<Evil />\n```\nInline `<Badge label="x" />` example.\n';
  assert.deepEqual(extractMdxComponents(doc).map((u) => u.name), ['Callout', 'Quiz']);
  assert.deepEqual(validateMdxDocument(doc), []);
  assert.match(validateMdxDocument('<Evil />')[0], /not an allowlisted/);
  assert.match(validateMdxDocument('<Video url="https://x" />')[0], /legacy alias; author <YouTube>/);
  assert.match(validateMdxDocument('<Badge label={x} />')[0], /must be a string, not an expression/);
  assert.match(validateMdxDocument('<Badge label="a" label="b" />')[0], /more than once/);
  assert.match(validateMdxDocument('<Callout>never closed')[0], /missing its closing/);
  assert.match(validateMdxDocument('<Progress value="140" />')[0], /0 to 100/);
  assert.deepEqual(validateMdxDocument(null), ['MDX document must be a string']);
  const plain = mdxToPlainText(doc);
  assert.match(plain, /Hi/); assert.match(plain, /Read this\./); assert.match(plain, /Pick\?/);
  assert.ok(!plain.includes('answer') && !/\bb\b.*correct/i.test(plain));
  assert.ok(!mdxToPlainText('<Image src="https://example.com/x.png" alt="A diagram" />').includes('example.com'));
  assert.match(mdxToPlainText('<YouTube id="dQw4w9WgXcQ" title="Talk" />'), /Talk/);
  assert.equal(mdxToPlainText(null), '');
  // Nested same-name components match the outer close tag.
  const nested = extractMdxComponents('<Accordion title="a"><Accordion title="b">inner</Accordion></Accordion>');
  assert.equal(nested[0].closed, true);
  assert.match(nested[0].children, /inner/);
});

test('mdxReadingStats: words/minutes/components/headings, junk-safe', () => {
  const doc = '# Title\n\n' + 'word '.repeat(201) + '\n\n<Quiz question="Pick one?" options="a|b" answer="secretword" />\n\n```\n# not a heading\n```\n';
  const s = mdxReadingStats(doc);
  assert.equal(s.headings, 1); assert.equal(s.components, 1);
  assert.ok(s.words >= 202 && s.readingMinutes === 2, JSON.stringify(s));
  assert.deepEqual(mdxReadingStats(null), { words: 0, characters: 0, readingMinutes: 0, components: 0, headings: 0 });
  assert.equal(mdxReadingStats('hello world').readingMinutes, 1);
});

test('mdxOutline: levels/slugs/dedupe, fences+frontmatter excluded, junk-safe', () => {
  const doc = '---\ntitle: x\n---\n# Intro\n\n## **Setup** [Guide](https://e.com)\n\n```\n# not a heading\n```\n# Intro\n';
  assert.deepEqual(mdxOutline(doc), [
    { level: 1, text: 'Intro', slug: 'intro' },
    { level: 2, text: 'Setup Guide', slug: 'setup-guide' },
    { level: 1, text: 'Intro', slug: 'intro-1' },
  ]);
  assert.deepEqual(mdxOutline(null), []);
  assert.deepEqual(mdxOutline('no headings'), []);
});

test('mdxComponentInventory: registry order, nested counted, code/unknown excluded', () => {
  const doc = '<Quiz question="q?" options="a|b" answer="a" />\n<Accordion title="t"><Callout>hi</Callout></Accordion>\n<Callout>again</Callout>\n```\n<Chart data="A:1" />\n```\n<Evil /> <Video url="https://youtu.be/x" />';
  assert.deepEqual(mdxComponentInventory(doc), [
    { name: 'Callout', count: 2 }, { name: 'Quiz', count: 1 }, { name: 'Accordion', count: 1 },
  ]);
  assert.deepEqual(mdxComponentInventory(null), []);
  const unused = mdxUnusedComponentNames(doc);
  assert.equal(unused.length, 15);
  assert.ok(unused.includes('Tabs') && !unused.includes('Callout'));
  assert.equal(mdxUnusedComponentNames('').length, 18);
});

test('mdxLinkInventory: dedupe/order, fences+frontmatter excluded, junk-safe', () => {
  const doc = '---\ntitle: [x](https://fm.example)\n---\n[a](https://e.com) [again](https://e.com) ![pic](i.png "t") [b](/local)\n```\n[c](https://fence.example)\n```';
  assert.deepEqual(mdxLinkInventory(doc), [
    { kind: 'link', label: 'a', url: 'https://e.com' },
    { kind: 'image', label: 'pic', url: 'i.png' },
    { kind: 'link', label: 'b', url: '/local' },
  ]);
  assert.deepEqual(mdxLinkInventory(null), []);
  assert.deepEqual(mdxLinkInventory('no links'), []);
});

test('round 25: mdxBlocks Notion split/turn/move parity with InkForge v6.1', async () => {
  const m = await import('../dist/index.js');
  assert.equal(typeof m.mdxBlocks, 'function', 'build before test: npm run build');
  const doc = '# Head\nPara\n\n<Callout type="tip">\n\nInner\n\n</Callout>\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- [ ] one\n- [x] two';
  assert.deepEqual(m.mdxBlocks(doc).map((b) => b.kind), ['heading', 'text', 'component', 'table', 'task']);
  assert.equal(m.mdxTurnBlock('Hello world', 'heading'), '## Hello world');
  assert.equal(m.mdxTurnBlock('- [x] Done', 'text'), 'Done');
  assert.equal(m.mdxDuplicateBlock(m.mdxBlocks(doc), 0)[1].text, '# Head');
  assert.equal(m.mdxInsertBlockAfter(m.mdxBlocks(doc), 0, '<Badge label="x" />')[1].kind, 'component');
  assert.equal(m.mdxBlocksTruncated(doc), false);
  assert.equal(m.mdxBlocksTruncated('x'.repeat(2000001)), true);
  assert.deepEqual(m.mdxBlocks(null), []);
});

test('round 26: languages, 12 colour themes, blog frontmatter', async () => {
  const m = await import('../dist/index.js');
  assert.equal(m.mdxLanguages.length, 8);
  assert.equal(m.mdxColourThemes.length, 12);
  const b = m.mdxBlogFrontmatter({ title: 'Mera Post!', lang: 'hinglish', date: '2027-01-01', tags: 'java, spring' });
  assert.equal(b.frontmatter.slug, 'mera-post');
  assert.equal(b.frontmatter.lang, 'hinglish');
  assert.equal(b.frontmatter.draft, true);
  assert.match(b.markdown, /type: blog/);
  assert.equal(m.mdxBlogFrontmatter({ lang: 'xx' }).frontmatter.lang, 'en');
});

test('round 29: mdxDocMode override wins, mdxModeFileName swaps extension only', async () => {
  const m = await import('../dist/index.js');
  assert.equal(m.mdxDocMode('post.md', '<Callout>hi</Callout>', 'md'), 'md');
  assert.equal(m.mdxDocMode('post.md', '<Callout>hi</Callout>'), 'mdx');
  assert.equal(m.mdxDocMode('post.mdx', ''), 'mdx');
  assert.equal(m.mdxDocMode('post.md', '# hi', 'junk'), 'md');
  assert.equal(m.mdxModeFileName('my post.md', 'mdx'), 'my post.mdx');
  assert.equal(m.mdxModeFileName('', 'md'), 'untitled.md');
});

test('round 30: Spotify artist + embed URLs validate (music parity)', () => {
  assert.deepEqual(validateMdxProps('Spotify', { url: 'https://open.spotify.com/artist/4uLU6hMCjMI75M1A2tKUQC' }), []);
  assert.deepEqual(validateMdxProps('Spotify', { url: 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC' }), []);
  assert.deepEqual(validateMdxProps('Spotify', { url: 'https://open.spotify.com/intl-hi/artist/4uLU6hMCjMI75M1A2tKUQC' }), []);
  assert.match(validateMdxProps('Spotify', { url: 'https://open.spotify.com/user/4uLU6hMCjMI75M1A2tKUQC' })[0], /artist/);
});

test('round 31: Tweet www/mobile hosts validate (editor=portfolio parity)', () => {
  for (const url of ['https://www.x.com/user/status/1234567890', 'https://www.twitter.com/user/status/1234567890', 'https://mobile.twitter.com/user/status/1234567890', 'https://x.com/i/status/1234567890'])
    assert.deepEqual(validateMdxProps('Tweet', { url }), [], url);
  assert.match(validateMdxProps('Tweet', { url: 'https://evil-x.com/user/status/123' })[0], /x\.com status/);
});
test('round 32: language htmlLang/dir, blog junk/date/YAML, filename path strip', async () => {
  const m = await import('../dist/index.js');
  assert.equal(m.getMdxLanguage('hinglish').htmlLang, 'hi');
  assert.equal(m.getMdxLanguage('ar').dir, 'rtl');
  assert.equal(m.getMdxLanguage('xx').code, 'en');
  assert.equal(m.getMdxLanguage(null).code, 'en');
  assert.equal(m.mdxBlogFrontmatter(null).frontmatter.title, 'Untitled post');
  assert.equal(m.mdxBlogFrontmatter('junk').frontmatter.draft, true);
  assert.notEqual(m.mdxBlogFrontmatter({ date: '2026-02-30' }).frontmatter.date, '2026-02-30');
  assert.equal(m.mdxBlogFrontmatter({ date: '2028-02-29' }).frontmatter.date, '2028-02-29');
  const b = m.mdxBlogFrontmatter({ title: 'A\\', tags: ['Java', 'java', 'a"b', 'x\\'] });
  assert.deepEqual(b.frontmatter.tags, ['Java', 'a b', 'x']);
  assert.doesNotMatch(b.markdown, /\\\\"/);
  assert.equal(m.mdxModeFileName('dir/sub/my post.md', 'mdx'), 'my post.mdx');
  assert.equal(m.mdxModeFileName('..\\evil.mdx', 'md'), 'evil.md');
  assert.equal(m.mdxModeFileName('...md', 'mdx'), 'untitled.mdx');
  assert.equal(m.mdxModeFileName(null, 'md'), 'untitled.md');
});

test('round 33: colour theme labels + lookup/cycle, language cycle subset', async () => {
  const m = await import('../dist/index.js');
  assert.deepEqual(m.mdxColourThemes[0], { id: 'mint', label: 'Mint', accent: '#34d399' });
  assert.ok(m.mdxColourThemes.every((t) => t.label && Object.isFrozen(t)));
  assert.equal(m.getMdxColourTheme('ocean').label, 'Ocean');
  assert.equal(m.getMdxColourTheme('junk').id, 'mint');
  assert.equal(m.getMdxColourTheme(null).id, 'mint');
  assert.equal(m.nextMdxColourTheme('mint').id, 'ocean');
  assert.equal(m.nextMdxColourTheme('mono').id, 'mint');
  assert.equal(m.nextMdxColourTheme('junk').id, 'mint');
  assert.equal(m.nextMdxLanguage('en').code, 'hi');
  assert.equal(m.nextMdxLanguage('ar').code, 'en');
  assert.equal(m.nextMdxLanguage('junk').code, 'en');
  assert.equal(m.nextMdxLanguage('hi', ['en', 'hi', 'hinglish']).code, 'hinglish');
  assert.equal(m.nextMdxLanguage('hinglish', ['en', 'hi', 'hinglish']).code, 'en');
  assert.equal(m.nextMdxLanguage('en', ['junk', 'en', 'en']).code, 'en');
  assert.equal(m.nextMdxLanguage('en', 'junk').code, 'hi');
  assert.equal(m.nextMdxLanguage('en', []).code, 'hi');
});
