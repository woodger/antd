import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/DialogIconPrefixFixtures.svelte';

it('renders closed Drawer, Modal and confirmation with their namespaced glyphs', () => {
  const { body, head } = render(Fixture, { props: { preload: true } });

  expect(body.match(/<span class="glyph glyph-close[^"]*"/g)).toHaveLength(3);
  expect(body).toMatch(/<span class="glyph glyph-info-circle[^"]*"[^>]*aria-hidden="true"/);
  expect(body).toMatch(/<svg[^>]*data-icon="info-circle"/);
  expect(body).not.toMatch(/<dialog[^>]*\sopen(?:[\s=>])/);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="dialog-icon-nonce"/
  );
});
