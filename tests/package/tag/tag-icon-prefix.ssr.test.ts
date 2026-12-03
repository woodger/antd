import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TagIconPrefixFixtures.svelte';

it('renders the inherited close and authored icon namespaces with decorative semantics', () => {
  const { body, head } = render(Fixture);

  expect(body).toMatch(/<button[^>]*class="[^"]*ant-tag-close-icon[^"]*"[^>]*>/);
  expect(body).toMatch(/<span[^>]*class="glyph glyph-close[^"]*"[^>]*aria-hidden="true"/);
  expect(body).toMatch(/<svg[^>]*viewBox="64 64 896 896"[^>]*data-icon="close"/);
  expect(body.match(/<span[^>]*class="ant-tag-icon glyph[^"]*"[^>]*aria-hidden="true" inert/g))
    .toHaveLength(3);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="tag-icon-nonce"/
  );
});
