import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { Pagination, type PaginationSizeChangerProps } from '@woodger/antd';
import PaginationSizeValueFixture, {
  type PaginationSizeValueCase
} from '../../browser/fixtures/PaginationSizeValueFixture.svelte';
import reference from '../../reference/ant-design-pagination-size-value-reference.json';
import labeledReference from '../../reference/ant-design-pagination-labeled-size-reference.json';

for (const source of reference.ssr) {
  const sample = reference.samples.find(row => row.sample.id === source.id);
  if (!sample) throw new Error('Missing a Pagination size profile');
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

it('accepts labeled and aliased sizes and exposes numeric Select callbacks', () => {
  expectTypeOf<PaginationSizeChangerProps['labelInValue']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<PaginationSizeChangerProps['mode']>().toEqualTypeOf<undefined>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onChange']>>()
    .parameter(0).toEqualTypeOf<number>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onSelect']>>()
    .parameter(0).toEqualTypeOf<number>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onDeselect']>>()
    .parameter(0).toEqualTypeOf<number>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onActive']>>()
    .parameter(0).toEqualTypeOf<number | null>();
  expectTypeOf<NonNullable<PaginationSizeChangerProps['onValueChange']>>()
    .parameter(0).toEqualTypeOf<number | undefined>();
  const showSizeChanger: PaginationSizeChangerProps = {
    labelInValue: true,
    fieldNames: { value: 'size', label: 'caption' },
    options: [{ size: '20', caption: 'Twenty' }]
  };

  const { body } = render(Pagination, { props: { total: 35, showSizeChanger } });

  expect(body).toContain('role="combobox"');
});

it('records the React single-size contract and the invalid built-in conversions', () => {
  const { version, revision, captureSha256, repeatSha256 } = labeledReference.reference;
  expect({ version, revision }).toMatchObject({
    version: reference.reference.version, revision: reference.reference.revision
  });
  expect(captureSha256).toBe(repeatSha256);

  for (const { frames, diagnostics } of labeledReference.raw) {
    expect(frames.at(-1)?.range).toBe('NaN-NaN/200');
    expect(frames.at(-1)?.events).toContainEqual(['pager-change', 4, 'NaN']);
    expect(diagnostics.length).toBeGreaterThan(0);
  }
  for (const { diagnostics } of labeledReference.counterpart) {
    expect(diagnostics).toEqual([]);
  }
  expect(labeledReference.primitive.diagnostics).toEqual([]);
  const provider = labeledReference.counterpart.find(entry => entry.sample.id === 'labeled-provider');
  for (const sample of [provider, labeledReference.primitive]) {
    expect(sample?.frames.at(-1)?.events.slice(-2)).toEqual([['active', '20'], ['open', false]]);
  }

  // This earlier Svelte sample records the order before Select aligned filtered activation.
  expect(labeledReference.nativePrimitive.diagnostics).toEqual([]);
  expect(labeledReference.nativePrimitive.frames.at(-1)?.events.slice(-2))
    .toEqual([['open', false], ['active', 20]]);
});
