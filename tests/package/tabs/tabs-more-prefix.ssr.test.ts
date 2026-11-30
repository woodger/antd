import { expect, it } from 'vitest';
import reference from '../../reference/ant-design-tabs-more-prefix-ssr-reference.json';
import { renderTabsMorePrefix } from '../../browser/fixtures/tabs-more-prefix.server';
import type { MorePrefixPhase } from '../../browser/fixtures/TabsMorePrefixFixtures.svelte';

const prefixes: Record<string, string> = {
  omitted: 'owner-tabs-dropdown', alpha: 'alpha-more', undefined: 'rc-dropdown', empty: ''
};

for (const sample of reference.cases) {
  it(`uses the source trigger classes and defers More content during SSR with ${sample.phase}`, () => {
    const { body } = renderTabsMorePrefix(sample.phase as MorePrefixPhase);
    const button = /<button(?=[^>]*id="probe-tabs-more")[^>]*>/;
    const source = sample.html.match(button)?.[0];
    const markup = body.match(button)?.[0];
    const shell = body.match(/<div(?=[^>]*data-ant-tabs-part="dropdown")[^>]*>/)?.[0];
    const prefix = prefixes[sample.phase];

    expect(source).toContain(`class="owner-tabs-nav-more ${prefix}-open"`);
    expect(markup).toContain(`owner-tabs-nav-more ${prefix}-open`);
    expect(markup).toContain('aria-controls="probe-tabs-more-popup"');
    expect(markup).toContain('aria-expanded="false"');
    expect(shell).toContain(`${prefix}-show-arrow`);
    expect(shell).toContain('hidden');
    expect(sample.html).not.toContain('aria-label="More draft"');
    expect(body).not.toContain('aria-label="More draft"');
    expect(body).not.toContain('id="probe-tabs-more-popup"');
  });
}
