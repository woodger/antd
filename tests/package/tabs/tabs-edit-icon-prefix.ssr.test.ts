import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TabsEditIconPrefixFixtures.svelte';

it('renders the inherited add and remove icons and scoped stylesheet before hydration', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-plus');
  expect(body).toContain('glyph glyph-close');
  expect(body).toContain('anticon anticon-plus');
  expect(body).toContain('data-ant-tabs-icon-prefix="glyph"');
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="tabs-prefix:ant-tabs:ant:glyph"[^>]*nonce="tabs-icon-nonce"[^>]*>/
  );
  expect(head).toContain('[data-ant-tabs-icon-prefix="glyph"]');
  expect(head).toContain('[class~="glyph"]');
});
