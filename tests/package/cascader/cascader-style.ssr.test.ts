import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import CascaderStyleFixtures from '../../browser/fixtures/CascaderStyleFixtures.svelte';

describe('Cascader CSS object styles in the public package', () => {
  it('renders the provider, local root and tag declarations on the server', () => {
    const { body } = render(CascaderStyleFixtures);

    expect(body).toContain('min-height:37px');
    expect(body).toContain('--cascade-root:direct');
    expect(body).toContain('padding-inline-start:2px');
    expect(body).toContain('font-weight:500');
    expect(body).toContain('font-weight:650');
    expect(body).toContain('color:rgb(34, 45, 56)');
    expect(body).not.toContain('[object Object]');
  });
});
