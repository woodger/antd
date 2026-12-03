import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/SelectionIconPrefixFixtures.svelte';

it('renders icon prefixes and their inherited CSP nonce before mounting the selector editors', () => {
  const { body, head } = render(Fixture);
  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];

  for (const prefix of ['glyph', 'local']) {
    const iconStyles = styles.filter(([, attrs]) => attrs.includes(`icon-prefix:${prefix}"`));
    expect(iconStyles).toHaveLength(1);
    expect(iconStyles[0]?.[1]).toContain('nonce="selection-icon-nonce"');
    expect(iconStyles[0]?.[2]).toContain(`[class~="${prefix}-spin"]`);
    expect(body).toContain(`${prefix} ${prefix}-loading ${prefix}-spin`);
  }
  expect(head).not.toContain('data-ant-svelte-theme="icon-prefix:anticon"');
  expect(body).toContain('anticon anticon-loading anticon-spin');
});
