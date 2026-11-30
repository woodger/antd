import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { Pagination, type PaginationSizeChangerProps } from '@woodger/antd';
import PaginationSizeValueFixture, {
  type PaginationSizeValueCase
} from '../../browser/fixtures/PaginationSizeValueFixture.svelte';
import reference from '../../reference/ant-design-pagination-size-value-reference.json';

for (const source of reference.ssr) {
  const sample = reference.samples.find(row => row.sample.id === source.id);
  if (!sample) throw new Error('Missing a Pagination size profile');
  if (sample.sample.local === 'strings' || sample.sample.local === 'labeled') continue;

  it(`renders the selected size without server callbacks for ${source.id}`, () => {
    const profile = sample.sample as PaginationSizeValueCase;
    const { body } = render(PaginationSizeValueFixture, { props: { profile } });
    const rendered = body.replace(/<!--.*?-->/g, '');
    const fields = body.match(/<input\b[^>]*role="combobox"[^>]*>/g) ?? [];

    expect(fields).toHaveLength(source.control);
    if (source.label) {
      const label = source.label === 'Page Size' ? 'Items per page' : source.label;
      expect(fields[0]).toContain(`aria-label="${label}"`);
    }
    expect(rendered).toContain(`>${sample.frames[0].range}<`);
    expect(rendered).toContain(`id="probe-events">${JSON.stringify(source.events)}</output>`);
  });
}

it('accepts an aliased size and exposes numeric Select callbacks', () => {
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onChange']>>()
    .parameter(0).toEqualTypeOf<number>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onSelect']>>()
    .parameter(0).toEqualTypeOf<number>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onActive']>>()
    .parameter(0).toEqualTypeOf<number | null>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onValueChange']>>()
    .parameter(0).toEqualTypeOf<number | undefined>();
  const showSizeChanger: PaginationSizeChangerProps = {
    fieldNames: { value: 'size', label: 'caption' },
    options: [{ size: '20', caption: 'Twenty' }]
  };

  const { body } = render(Pagination, { props: { total: 35, showSizeChanger } });

  expect(body).toContain('role="combobox"');
});
