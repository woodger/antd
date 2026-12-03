import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PaginationIconPrefixFixtures.svelte';

it('renders inherited paging glyphs and the CSP nonce on their icon reset', () => {
  const { body, head } = render(Fixture);

  for (const glyph of ['left', 'right', 'double-left', 'double-right', 'ellipsis']) {
    expect(body).toContain(`class="glyph glyph-${glyph}`);
  }
  expect(body).toContain('class="local local-left');
  expect(body).toContain('class="anticon anticon-left');
  expect(body).toContain('data-pager-authored="next" class="own-next"');

  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];
  for (const namespace of ['glyph', 'local']) {
    const scope = styles.filter(([, attrs]) =>
      attrs.includes(`data-ant-svelte-theme="icon-prefix:${namespace}"`));
    expect(scope).toHaveLength(1);
    expect(scope[0]?.[1]).toContain('nonce="pagination-icon-nonce"');
    expect(scope[0]?.[2]).toContain(`[class~="${namespace}"] svg`);
  }
});
