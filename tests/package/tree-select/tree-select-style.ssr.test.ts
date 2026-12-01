import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import TreeSelectStyleFixtures from '../../browser/fixtures/TreeSelectStyleFixtures.svelte';

describe('TreeSelect CSS object styles in the public package', () => {
  it('renders the direct root style and the composed provider slots', () => {
    const { body } = render(TreeSelectStyleFixtures);

    expect(body).toContain('min-height:39px');
    expect(body).toContain('--tree-root:direct');
    expect(body).toContain('padding-inline-start:4px');
    expect(body).toContain('padding-inline-start:2px');
    expect(body).toContain('font-weight:500');
    expect(body).toContain('font-weight:650');
    expect(body).not.toContain('--tree-config-unused');
    expect(body).not.toContain('[object Object]');
  });
});
