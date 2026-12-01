import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import MenuCssObjectFixtures from '../../browser/fixtures/MenuCssObjectFixtures.svelte';

describe('packaged Menu CSS objects', () => {
  it('serializes root, item, group, divider and popup styles on the server', () => {
    const { body } = render(MenuCssObjectFixtures);

    expect(body).toContain('--menu-root:local-direct');
    expect(body).toContain('padding-block-end:10px');
    expect(body).toContain('font-weight:640');
    expect(body).toContain('--menu-row:own');
    expect(body).toContain('margin-block-start:3px');
    expect(body).toContain('border-block-start-width:2px');
    expect(body).toContain('margin-block-end:5px');
    expect(body).toContain('border-radius:6px;opacity:0.9;z-index:1435;max-width:210px');
    expect(body).not.toContain('[object Object]');
  });
});
