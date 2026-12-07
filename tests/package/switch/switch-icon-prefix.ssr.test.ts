import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/SwitchIconPrefixFixtures.svelte';

it('renders the inherited loading glyph and its scoped styles with the provider nonce', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-loading glyph-spin');
  expect(body).toContain('data-icon="loading"');
  expect(body).toContain('data-ant-switch-icon-prefix="glyph"');
  expect(body.match(/aria-busy="true"/g)).toHaveLength(2);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="switch-prefix:ant-switch:glyph"[^>]*nonce="switch-icon-nonce"/
  );
  expect(head).toContain('[class~="glyph"]');
});
