import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import TableStyleFixtures from '../../browser/fixtures/TableStyleFixtures.svelte';

describe('Table and Pagination CSS objects through the public package', () => {
  it('renders the table, column and pager declarations on the server', () => {
    const { body } = render(TableStyleFixtures);

    expect(body).toContain('--source-root:table-style');
    expect(body).toContain('padding-block:9px');
    expect(body).toContain('color:rgb(81, 91, 101)');
    expect(body).toContain('--source-pager:owned-pager-style');
    expect(body).toContain('--source-pager-item:table-local');
    expect(body).toContain('--source-pager:standalone-direct');
    expect(body).toContain('value="One"');
  });
});
