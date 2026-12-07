import type { ComponentProps, Snippet } from 'svelte';
import type {
  RenderEmptyContent, Table, TableColumn, TableExpandable, TableKey, TableRowSelectMethod,
  TableRowSelection, TableSelectionCellRender, TableSelectionItem, TableSelectionPreset,
  TableSelectionTitleRender
} from '@woodger/antd';

interface Row { key: number; name: string; }
type Props = ComponentProps<typeof Table<Row>>;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type CellArgs = [checked: boolean, record: Row, index: number, origin: Snippet];
type TitleArgs = [checkbox: Snippet | undefined];
type CellRender = Snippet<CellArgs> | { render: (...args: CellArgs) => RenderEmptyContent; };
type TitleRender = Snippet<TitleArgs> | { render: (...args: TitleArgs) => RenderEmptyContent; };

export type TableSelectionContracts = [
  Assert<Equal<Props['rowSelection'], boolean | TableRowSelection<Row> | undefined>>,
  Assert<Equal<Parameters<NonNullable<Props['onSelectionChange']>>, [
    keys: TableKey[], rows: Row[], info: { type: 'single' | 'all'; }
  ]>>,
  Assert<Equal<Parameters<NonNullable<TableRowSelection<Row>['onChange']>>, [
    keys: TableKey[], rows: Row[], info: { type: TableRowSelectMethod; }
  ]>>,
  Assert<Equal<typeof Table.SELECTION_ALL, 'SELECT_ALL'>>,
  Assert<Equal<typeof Table.SELECTION_ALL | typeof Table.SELECTION_INVERT
    | typeof Table.SELECTION_NONE, TableSelectionPreset>>,
  Assert<typeof Table.SELECTION_COLUMN | typeof Table.EXPAND_COLUMN extends TableColumn<Row>
    ? true : false>,
  Assert<Equal<TableSelectionCellRender<Row>, CellRender>>,
  Assert<Equal<TableSelectionTitleRender, TitleRender>>,
  Assert<Equal<TableRowSelection<Row>['renderCell'], CellRender | undefined>>,
  Assert<Equal<TableRowSelection<Row>['columnTitle'], Exclude<RenderEmptyContent, Snippet> | TitleRender>>,
  Assert<Equal<TableExpandable<Row>['columnTitle'], RenderEmptyContent>>,
  Assert<Equal<TableSelectionItem['text'], RenderEmptyContent>>,
  Assert<Equal<TableRowSelection<Row>['onCell'], TableColumn<Row>['onCell']>>
];
