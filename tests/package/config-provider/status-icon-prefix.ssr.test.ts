import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/StatusIconPrefixFixtures.svelte';

it('renders status icon classes and CSP-protected size and close rules in the public package', () => {
  const { body, head } = render(Fixture);
  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];

  expect(body).toContain('glyph glyph-close');
  expect(body).toContain('glyph glyph-check');
  expect(body).toContain('glyph glyph-warning');
  expect(body).toContain('local local-check-circle');
  expect(body).toContain('anticon anticon-check-circle');

  for (const [component, selector] of [['alert', 'glyph-close'], ['progress', 'glyph'], ['result', 'glyph']]) {
    const scoped = styles.filter(([, attrs]) => attrs.includes(`${component}-prefix:ant-${component}"`));
    expect(scoped.length).toBeGreaterThan(0);
    for (const [, attrs, css] of scoped) {
      expect(attrs).toContain('nonce="status-icon-nonce"');
      expect(css).toContain(`[data-ant-${component}-icon-prefix=`);
    }
    expect(scoped[0]?.[2]).toContain(`[class~="${selector}"]`);
  }
});
