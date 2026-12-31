import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mdxComponents, mdxComponentNames, isAllowlistedMdxComponent, validateMdxProps } from '../dist/index.js';

test('registry has the 17 InkForge palette components', () => {
  assert.equal(mdxComponents.length, 17);
  for (const name of ['Callout', 'YouTube', 'Calculator', 'Accordion', 'Steps', 'Badge', 'Progress', 'Timeline'])
    assert.ok(isAllowlistedMdxComponent(name), name);
  assert.equal(isAllowlistedMdxComponent('Evil'), false);
  assert.equal(new Set(mdxComponentNames).size, 17);
});

test('every component has snippet + chatbot hint', () => {
  for (const c of mdxComponents) {
    assert.match(c.snippet, new RegExp(`<${c.name}[\\s/>]`));
    assert.ok(c.chatbotHint.length > 0);
  }
});

test('prop validation: required, enum, unknown', () => {
  assert.deepEqual(validateMdxProps('YouTube', { id: 'abc' }), []);
  assert.match(validateMdxProps('YouTube', {})[0], /requires prop "id"/);
  assert.match(validateMdxProps('Callout', { type: 'loud' })[0], /must be one of/);
  assert.match(validateMdxProps('Evil', {})[0], /not an allowlisted/);
});
