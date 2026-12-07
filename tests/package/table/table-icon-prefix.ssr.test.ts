import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TableIconPrefixFixtures.svelte';

it('renders the icon namespace and a matching CSP nonce on the server', () => {
  const { body, head } = render(Fixture);

  for (const namespace of ['glyph', 'local', 'anticon']) {
    for (const icon of ['caret-up', 'caret-down', 'filter', 'down']) {
      expect(body).toContain(`class="${namespace} ${namespace}-${icon}`);
    }
  }
  expect(body).toContain('data-authored-icon="sort" class="own-sort"');
  expect(body).toContain('data-authored-icon="filter" class="own-filter"');

  const styles = [...head.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)];
  for (const namespace of ['glyph', 'local']) {
    const scopes = styles.filter(([, attrs]) =>
      attrs.includes(`data-ant-svelte-theme="icon-prefix:${namespace}"`));
    expect(scopes).toHaveLength(1);
    expect(scopes[0]?.[1]).toContain('nonce="table-icon-nonce"');
    expect(scopes[0]?.[2]).toContain(`[class~="${namespace}"] svg`);
  }
});
