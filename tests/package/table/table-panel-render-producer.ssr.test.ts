import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import { Table, type TableProps } from '@woodger/antd';
import Fixture from '../../browser/fixtures/TablePanelRenderProducerFixture.svelte';
import type { TablePanelProducerProfile } from '../../browser/table-panel-render-producer-driver';

const samples: [TablePanelProducerProfile, string, number, number][] = [
  ['inline', '1,2', 2, 39],
  ['top', '1,2,3,4', 4, 74],
  ['bottom', '1,2,3,4,5,6', 6, 105]
];

it.each(samples)('renders value-producing panels and %s summary placement', (profile, keys, count, total) => {
  const { body } = render(Fixture, { props: { profile } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(markup).toContain(`<strong>Page</strong> ${keys} / 0`);
  expect(markup).toContain(`Count ${count}`);
  expect(markup).toContain(`data-summary-keys="${keys}"`);
  expect(markup).toContain(`>Total ${total}</td>`);
  expect(markup).toContain('aria-label="Summary draft"');
  if (profile !== 'inline') {
    expect(markup).toContain(`data-ant-table-pin-summary="${profile}"`);
    expect(markup).toContain(`data-ant-table-part="summary" data-fixed="${profile}"`);
  }
});

it('supplies empty page data while rendering zero and omitting an empty summary', () => {
  interface Row { key: string; }
  const title = vi.fn(() => 0);
  const footer = vi.fn(() => null);
  const renderContent = vi.fn(() => null);
  const props: TableProps<Row> = {
    columns: [{ key: 'key', dataIndex: 'key' }],
    dataSource: [],
    title: { render: title },
    footer: { render: footer },
    summary: { fixed: 'top', renderContent },
    scroll: { y: 180 }
  };

  const { body } = render(Table<Row>, { props });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(title).toHaveBeenCalledWith([]);
  expect(footer).toHaveBeenCalledWith([]);
  expect(renderContent).toHaveBeenCalledWith([]);
  expect(markup).toMatch(/<div class="ant-table-title[^"]*"[^>]*>0<\/div>/);
  expect(markup).toMatch(/<div class="ant-table-footer[^"]*"[^>]*><\/div>/);
  expect(markup).not.toContain('<tfoot');
  expect(markup).not.toContain('data-ant-table-pin-summary');
});
