import type { Snippet } from 'svelte';
import type {
  RenderEmptyContent, TableColumn, TableColumnRender, TableDataIndex, TableLayout, TableProps
} from '@woodger/antd';

interface Row { key: number; person: { name: string; }; }
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type Render = NonNullable<TableColumn<Row>['render']>;
type CellSnippet = Snippet<[record: Row, index: number, value?: unknown]>;
type CellProducer = { render: (value: unknown, record: Row, index: number) => RenderEmptyContent; };

export type TableColumnLayoutContracts = [
  Assert<readonly ['person', 'name'] extends TableDataIndex<Row> ? true : false>,
  Assert<readonly (string | number)[] extends TableDataIndex<Row> ? true : false>,
  Assert<'unknown-field' extends TableDataIndex<Row> ? false : true>,
  Assert<Snippet<[Row, number]> extends Render ? true : false>,
  Assert<Snippet<[Row, number, unknown]> extends Render ? true : false>,
  Assert<Equal<Render, CellSnippet | CellProducer>>,
  Assert<Equal<TableColumnRender<Row>, Render>>,
  Assert<Equal<TableProps<Row>['tableLayout'], TableLayout | undefined>>,
  Assert<Equal<TableColumn<Row>['minWidth'], number | undefined>>
];
