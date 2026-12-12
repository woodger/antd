import { Pagination, Table, TableFilter, TableSelectionMenu, type TableColumn } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';

interface Row {
  key: number;
  active: boolean;
}

const dataSource = Array.from({ length: 24 }, (_, key) => ({ key, active: key % 2 === 0 }));
const columns: TableColumn<Row>[] = [{
  key: 'active',
  dataIndex: 'key',
  title: 'ID',
  filters: [{ text: 'Inactive', value: false }],
  onFilter: (value, row) => value === row.active
}];

const props = {
  columns,
  dataSource,
  defaultFilters: { active: [false] },
  rowSelection: { selections: true },
  defaultSelectedRowKeys: [23]
};

it('keeps filtering and selection without controls or an implicit ten-row limit', () => {
  const { body } = render(Table<Row>, { props });

  expect(body.match(/data-row-key="\d+"/g)).toHaveLength(12);
  expect(body).toContain('data-row-key="23"');
  expect(body).not.toContain('data-row-key="22"');
  expect(body).toContain('ant-table-row-selected');
  expect(body).not.toContain('ant-table-selection-col-with-dropdown');
  expect(body).not.toContain('ant-table-selection-extra');
  expect(body).not.toContain('ant-table-filter-trigger');
  expect(body).not.toContain('<nav');
});

it('composes the three controls with the same filter, page and row selection state', () => {
  const components = {
    pagination: Pagination,
    filter: TableFilter,
    selectionMenu: TableSelectionMenu
  };

  const { body } = render(Table<Row>, {
    props: { ...props, components, defaultCurrent: 2 }
  });

  expect(body.match(/data-row-key="\d+"/g)).toEqual(['data-row-key="21"', 'data-row-key="23"']);
  expect(body).toContain('ant-table-row-selected');
  expect(body).toContain('ant-table-selection-col-with-dropdown');
  expect(body).toContain('ant-table-selection-extra');
  expect(body).toContain('ant-table-filter-trigger active');
  expect(body).toContain('aria-current="page"');
});
