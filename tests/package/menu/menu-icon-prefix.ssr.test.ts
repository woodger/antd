import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/MenuIconPrefixFixtures.svelte';

it('renders overflow and submenu glyphs with scoped icon rules on the server', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-ellipsis');
  expect(body).toContain('anticon anticon-ellipsis');
  expect(body).toContain('glyph glyph-right ant-dropdown-menu-submenu-arrow-icon');
  expect(body).toContain('class="local own-mark"');

  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];
  for (const scope of ['menu-prefix:ant-menu:ant:glyph', 'dropdown-trigger-icon:ant-dropdown:ant:glyph']) {
    const scoped = styles.filter(([, attrs]) => attrs.includes(`data-ant-svelte-theme="${scope}"`));
    expect(scoped.length).toBeGreaterThan(0);
    for (const [, attrs, css] of scoped) {
      expect(attrs).toContain('nonce="menu-icon-nonce"');
      expect(css).toContain('[class~="glyph');
    }
  }
});
