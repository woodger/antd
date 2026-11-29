import { expectTypeOf } from 'vitest';
import type { Component } from 'svelte';
import { Table } from '@woodger/antd';
import type {
  GetProps, TableColumnDeclarationProps, TableColumnGroupProps, TableColumnInput,
  TableComponentProps, TableProps
} from '@woodger/antd';

type Row = { key: number; metric: number; };
type TableExports = ReturnType<typeof Table<Row>>;

export const DeclarativeTable: Component<TableComponentProps<Row>, TableExports> = Table<Row>;

expectTypeOf<Table<Row>>().toEqualTypeOf<InstanceType<typeof Table<Row>>>();
expectTypeOf<GetProps<typeof Table<Row>>>().toEqualTypeOf<TableProps<Row>>();
expectTypeOf<TableProps<Row>>().toMatchTypeOf<TableComponentProps<Row>>();
expectTypeOf<TableProps<Row>['columns']>().toEqualTypeOf<readonly TableColumnInput<Row>[]>();
expectTypeOf<GetProps<typeof Table.Column<Row>>>().toEqualTypeOf<TableColumnDeclarationProps<Row>>();
expectTypeOf<GetProps<typeof Table.ColumnGroup<Row>>>().toEqualTypeOf<TableColumnGroupProps<Row>>();
