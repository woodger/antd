import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TreeIconPrefixFixtures.svelte';

it('renders inherited Tree glyphs with independent namespaces and the provider style nonce', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-holder');
  expect(body).toContain('glyph glyph-caret-down');
  expect(body).toContain('glyph glyph-minus-square');
  expect(body).toContain('glyph glyph-folder-open');
  expect(body).toContain('glyph glyph-file');
  expect(body).toContain('anticon anticon-caret-down');
  expect(body).toMatch(/<svg\b[^>]*viewBox="0 0 1024 1024"[^>]*data-icon="caret-down"/);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="tree-icon-nonce"[^>]*>/
  );
});
