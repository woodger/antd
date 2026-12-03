import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/NavigationIconPrefixFixtures.svelte';

it('renders decorative Collapse and Steps stock glyphs with the configured namespace', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-right ant-collapse-arrow');
  expect(body).toContain('glyph glyph-check ant-steps-item-icon-finish');
  expect(body).toContain('glyph glyph-close ant-steps-item-icon-error');
  expect(body).toContain('glyph glyph-ellipsis');
  expect(body).toContain('data-icon="right"');
  expect(body).toContain('data-icon="ellipsis"');
  expect(body).toContain('aria-expanded="false"');
  expect(head).toMatch(/data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="navigation-icon-nonce"/);
});
