import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import TableCallbackStyleFixtures from '../../browser/fixtures/TableCallbackStyleFixtures.svelte';

describe('Table callback CSS objects through the public package', () => {
  it('renders callback attributes and the winning slot declarations during SSR', () => {
    const { body } = render(TableCallbackStyleFixtures);

    expect(body).toContain('data-header-row-callback=""');
    expect(body).toContain('--header-row-callback:present');
    expect(body).toContain('padding-inline-start:5px');
    expect(body).toContain('--head-cell-ref:caller');
    expect(body).toContain('--row-ref:caller');
    expect(body).toContain('opacity:0.75');
    expect(body).toContain('color:rgb(25, 35, 45)');
    expect(body).toContain('value="Row 0"');
  });
});
