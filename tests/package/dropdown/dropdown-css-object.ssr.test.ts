import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import DropdownCssObjectFixtures from '../../browser/fixtures/DropdownCssObjectFixtures.svelte';

describe('packaged Dropdown CSS objects', () => {
  it('serializes the panel and delegated Menu styles on the server', () => {
    const { body } = render(DropdownCssObjectFixtures);

    expect(body).toContain('min-width:199px');
    expect(body).toContain('--dropdown-root:local');
    expect(body).toContain('--menu-owner:menu');
    expect(body).toContain('font-weight:650');
    expect(body).toContain('padding-inline-start:13px');
    expect(body).not.toContain('--menu-row:menu');
    expect(body).not.toContain('--suppressed-item-style');
    expect(body).not.toContain('[object Object]');
  });
});
