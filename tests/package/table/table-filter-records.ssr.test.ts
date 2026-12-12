import { Table } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import registry from '../../porting-registry';
import source from '../../reference/ant-design-table-filter-records-reference.json';
import { createFilterRecords, visibleFilterRecords } from './table-filter-records';

it('passes shallow row copies through successive Table filters in column order', () => {
  expect(source.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
  const { columns, dataSource, calls } = createFilterRecords();

  const { body } = render(Table<typeof dataSource[number]>, {
    props: { columns, dataSource, pagination: false }
  });

  expect(calls).toEqual(source.calls);
  expect(visibleFilterRecords(body)).toEqual(source.rows);
  expect(dataSource.map(row => row.name)).toEqual(['row-0', 'row-1', 'row-2', 'row-3']);
});
