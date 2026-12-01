import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import BreadcrumbCssObjectFixtures from '../../browser/fixtures/BreadcrumbCssObjectFixtures.svelte';

describe('packaged Breadcrumb CSS objects', () => {
  it('serializes root, item and separator styles while keeping the link href', () => {
    const { body } = render(BreadcrumbCssObjectFixtures);

    expect(body).toContain('--crumb-root:local-direct');
    expect(body).toContain('padding-block-start:8px');
    expect(body).toContain('font-weight:610');
    expect(body).toContain('margin-inline-end:2px');
    expect(body).toContain('href="#css-object-first"');
    expect(body).not.toContain('--crumb-item-external');
    expect(body).not.toContain('[object Object]');
  });
});
