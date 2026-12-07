import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TransferIconPrefixFixtures.svelte';

it('renders Transfer glyphs and scoped icon rules with the inherited CSP nonce', () => {
  const { body, head } = render(Fixture);

  for (const glyph of ['search', 'down', 'left', 'right', 'delete']) {
    expect(body).toContain(`class="glyph glyph-${glyph}"`);
  }
  expect(body).toContain('class="local local-down"');
  expect(body).toContain('class="anticon anticon-down"');
  expect(body).toContain('data-own-icon="menu" class="own-menu"');

  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];
  const transferRules = styles.filter(([, attrs]) =>
    attrs.includes('data-ant-svelte-theme="transfer-prefix:ant-transfer:ant:glyph"'));
  expect(transferRules.length).toBeGreaterThan(0);
  for (const [, attrs, css] of transferRules) {
    expect(attrs).toContain('nonce="transfer-icon-nonce"');
    expect(css).toContain('[data-ant-transfer-icon-prefix="glyph"]');
    expect(css).toContain('[class~="glyph-search"]');
    expect(css).toContain('.ant-btn [class~="glyph"]');
  }
});
