import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { Table, type TableColumn, type TableColumnRender } from '@woodger/antd';
import Fixture from '../../browser/fixtures/TableCellRenderProducerFixture.svelte';

it.each([false, true])('renders value-producing cells with virtual=%s', virtual => {
  const { body } = render(Fixture, { props: { virtual } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(markup).toContain('title="0"');
  expect(markup).toContain('>0</span>');
  expect(markup).toContain('>Null</strong>/0<input');
  expect(markup).toContain('missing/missing/1');
  expect(markup).toContain('parent/0');
  expect(markup).toContain('tail/1');
  expect(markup).not.toContain('Unexpected record');
});

it('contextually types the value, record, and index of a producer', () => {
  interface Row { key: string; score: number; }
  const producer: TableColumnRender<Row> = {
    render(value, record, index) {
      expectTypeOf(value).toEqualTypeOf<unknown>();
      expectTypeOf(record).toEqualTypeOf<Row>();
      expectTypeOf(index).toEqualTypeOf<number>();
      return value === record.score ? `${record.key}/${index}` : null;
    }
  };
  const columns: TableColumn<Row>[] = [{ key: 'score', dataIndex: 'score', render: producer }];
  const dataSource = [{ key: 'row', score: 5 }];

  const { body } = render(Table<Row>, { props: { columns, dataSource, pagination: false } });

  expect(body).toContain('row/0');
});
