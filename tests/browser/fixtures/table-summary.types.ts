import type { ComponentProps, Snippet } from 'svelte';
import type {
  RenderEmptyContent, Table, TableChange, TablePanelRender, TableRef, TableSummaryCellProps,
  TableSummaryConfig, TableSummaryContent, TableSummaryContentConfig, TableSummaryRowProps,
  TableSummaryCell, TableSummaryRow
} from '@woodger/antd';

interface Row { key: number; rank: number; }
type Props = ComponentProps<typeof Table<Row>>;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<Value extends true> = Value;
type PanelSnippet = Snippet<[data: readonly Row[]]>;
type PanelRender = PanelSnippet | { render: (data: readonly Row[]) => RenderEmptyContent; };

export type TableSummaryContracts = [
  Assert<Equal<Props['dataSource'], readonly Row[] | null | undefined>>,
  Assert<Equal<Props['onChange'], ((change: TableChange<Row>) => void) | undefined>>,
  Assert<Equal<TablePanelRender<Row>, PanelRender>>,
  Assert<Equal<Props['title'], PanelRender | undefined>>,
  Assert<Equal<Props['footer'], PanelRender | undefined>>,
  Assert<Equal<TableSummaryConfig<Row>['render'], PanelSnippet>>,
  Assert<Equal<TableSummaryContentConfig<Row>['renderContent'], (data: readonly Row[]) => TableSummaryContent>>,
  Assert<Equal<Props['summary'],
    PanelSnippet | TableSummaryConfig<Row> | TableSummaryContentConfig<Row> | undefined>>,
  Assert<Equal<ComponentProps<typeof TableSummaryCell>, TableSummaryCellProps>>,
  Assert<Equal<ComponentProps<typeof TableSummaryRow>, TableSummaryRowProps>>,
  Assert<Equal<ReturnType<typeof Table<Row>>['scrollTo'], TableRef['scrollTo']>>,
  Assert<Equal<Table<Row>['scrollTo'], TableRef['scrollTo']>>
];
