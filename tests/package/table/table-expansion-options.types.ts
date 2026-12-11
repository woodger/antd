import type { Snippet } from 'svelte';
import type {
  ConfigProviderProps, RenderEmptyContent, TableConfig, TableExpandable, TableExpandedRowRender,
  TableExpandIconInfo, TableExpandIconRender
} from '@woodger/antd';

interface Row { key: number; name: string; }

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type DetailArgs = [record: Row, index: number, indent: number, expanded: boolean];
type IconArgs = [info: TableExpandIconInfo<Row>, origin: Snippet];
type Details = Snippet<DetailArgs> | { render: (...args: DetailArgs) => RenderEmptyContent; };
type Icon = Snippet<IconArgs> | { render: (...args: IconArgs) => RenderEmptyContent; };

export type TableExpansionContracts = [
  Assert<Snippet<[Row, number]> extends TableExpandedRowRender<Row> ? true : false>,
  Assert<Equal<TableExpandedRowRender<Row>, Details>>,
  Assert<Equal<TableExpandable<Row>['expandedRowRender'], Details | undefined>>,
  Assert<Equal<TableExpandIconRender<Row>, Icon>>,
  Assert<Equal<TableExpandable<Row>['expandIcon'], Icon | undefined>>,
  Assert<Equal<NonNullable<TableConfig['expandable']>['expandIcon'], TableExpandIconRender | undefined>>,
  Assert<Equal<TableExpandIconInfo<Row>['record'], Row>>,
  Assert<Equal<ConfigProviderProps['table'], TableConfig | undefined>>
];
