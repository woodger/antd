import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PickerIconPrefixFixtures.svelte';

it('prepares stock picker and removal glyphs with the provider namespace and nonce', () => {
  const { body, head } = render(Fixture);

  expect(body.match(/class="glyph glyph-calendar\b/g)).toHaveLength(3);
  expect(body.match(/class="glyph glyph-clock-circle\b/g)).toHaveLength(2);
  expect(body.match(/class="glyph glyph-swap-right\b/g)).toHaveLength(2);
  expect(body.match(/class="glyph glyph-close-circle\b/g)).toHaveLength(5);
  expect(body.match(/class="glyph glyph-close\s/g)).toHaveLength(2);
  expect(body).toContain('data-authored-picker-icon');
  expect(body).toContain('data-authored-picker-clear');
  expect(head).toMatch(/data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="picker-icon-nonce"/);
});
