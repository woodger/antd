import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TourIconPrefixFixtures.svelte';

it('renders the icon namespace with the CSP nonce before Tour mounts its portal', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('data-tour-icon-namespace="glyph"');
  expect(body).not.toContain('Stored step');
  expect(body).not.toContain('<svg');
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="tour-icon-nonce"/
  );
  expect(head).toContain('[class~="glyph"]');
});
