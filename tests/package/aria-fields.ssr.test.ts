import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  ruRU, type BreadcrumbItem, type BreadcrumbProps, type CheckableTagGroupProps,
  type CheckableTagProps, type DrawerProps, type TableCellCallbackProps,
  type TableElementAttributes, type TableProps, type TableRowCallbackProps,
  type TableSummaryCellProps, type TableSummaryRowProps, type TagProps
} from '@woodger/antd';
import german from '@woodger/antd/locale/de_DE';
import registry from '../porting-registry';
import Fixture from '../browser/fixtures/AriaFieldsFixture.svelte';
import source from '../reference/ant-design-aria-fields-reference.json';

type Owner = BreadcrumbItem | BreadcrumbProps | CheckableTagGroupProps | CheckableTagProps
  | DrawerProps | TagProps | TableProps<{ key: number }> | TableCellCallbackProps
  | TableRowCallbackProps | TableElementAttributes<'table' | 'tr' | 'th' | 'td'>
  | TableSummaryCellProps | TableSummaryRowProps;

it('exposes ARIA text fields on the public owners and table callbacks', () => {
  type Fields = 'aria-description' | 'aria-braillelabel' | 'aria-brailleroledescription'
    | 'aria-rowindextext' | 'aria-colindextext';
  expectTypeOf<Owner[Fields]>().toEqualTypeOf<string | null | undefined>();
  expectTypeOf<BreadcrumbItem['role']>().toEqualTypeOf<BreadcrumbProps['role']>();

  expect(source.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
});

it('renders roles on the breadcrumb items and ARIA indices on their table owners', () => {
  const { body } = render(Fixture);

  expect(body).toMatch(/<a\b[^>]*role="link"[^>]*>/);
  expect(body).toMatch(/<span\b[^>]*role="note"[^>]*>/);
  expect(body.match(/<table\b[^>]*aria-braillelabel="Draft"[^>]*>/g)).toHaveLength(2);
  expect(body).toMatch(/<tr\b[^>]*aria-rowindextext="Headings"/);
  expect(body).toMatch(/<tr\b[^>]*aria-rowindextext="First result"/);
  expect(body).toMatch(/<th\b[^>]*aria-colindextext="Score column"/);
  expect(body).toMatch(/<td\b[^>]*aria-colindextext="Score"/);
});

it.each([
  { label: 'English', language: undefined, text: 'sortable' },
  { label: 'Russian', language: ruRU, text: 'сортируемый' },
  { label: 'German', language: german, text: 'sortierbar' },
  { label: 'empty', language: { global: { sortable: '' } }, text: '' }
])('uses the $label header description independently of aria-sort', ({ language, text }) => {
  const { body } = render(Fixture, { props: { language } });
  const headers = body.match(/<th\b[^>]*>/g) ?? [];

  expect(headers).toHaveLength(2);
  expect(headers[0]).toContain(`aria-description="${text}"`);
  expect(headers[0]).toContain('aria-sort="other"');
  expect(headers[1]).toContain('aria-description="Stable ID"');
  expect(headers[1]).toContain('aria-sort="none"');
});
