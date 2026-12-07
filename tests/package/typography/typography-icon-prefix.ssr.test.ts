import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TypographyIconPrefixFixtures.svelte';

it('renders inherited Typography glyph namespaces and the nonce on their reset styles', () => {
  const { body, head } = render(Fixture, { props: { initialEditing: true } });

  expect(body).toContain('glyph glyph-copy');
  expect(body).toContain('glyph glyph-enter ant-typography-edit-content-confirm');
  expect(body).toContain('local local-copy');
  expect(body).toContain('anticon anticon-copy');
  expect(body).toContain('Original draft</textarea>');

  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];
  for (const prefix of ['glyph', 'local']) {
    const scoped = styles.filter(([, attrs]) => attrs.includes(`data-ant-svelte-theme="icon-prefix:${prefix}"`));
    expect(scoped).toHaveLength(1);
    expect(scoped[0]?.[1]).toContain('nonce="typography-icon-nonce"');
    expect(scoped[0]?.[2]).toContain(`[class~="${prefix}-spin"]`);
  }
});
