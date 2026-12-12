import { expectTypeOf } from 'vitest';
import type { Component } from 'svelte';
import { Table, TableColumn, TableColumnGroup } from '@woodger/antd';
import type {
  GetProps, TableColumnDeclarationProps, TableColumnGroupProps, TableColumnInput,
  TableColumnType, TableComponentProps, TableProps
} from '@woodger/antd';

type Row = { key: number; metric: number; };
type TableExports = ReturnType<typeof Table<Row>>;

export const DeclarativeTable: Component<TableComponentProps<Row>, TableExports> = Table<Row>;

expectTypeOf<Table<Row>>().toEqualTypeOf<InstanceType<typeof Table<Row>>>();
expectTypeOf<GetProps<typeof Table<Row>>>().toEqualTypeOf<TableProps<Row>>();
expectTypeOf<TableProps<Row>>().toMatchTypeOf<TableComponentProps<Row>>();
expectTypeOf<TableProps<Row>['columns']>().toEqualTypeOf<readonly TableColumnInput<Row>[]>();
expectTypeOf<TableColumn<Row>>().toEqualTypeOf<TableColumnType<Row>>();
expectTypeOf<GetProps<typeof TableColumn<Row>>>().toEqualTypeOf<TableColumnDeclarationProps<Row>>();
expectTypeOf<GetProps<typeof TableColumnGroup<Row>>>().toEqualTypeOf<TableColumnGroupProps<Row>>();
