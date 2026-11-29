import TableRoot from './TableRoot.svelte';
import Column from './TableColumn.svelte';
import ColumnGroup from './TableColumnGroup.svelte';
import SummaryRoot from './TableSummary.svelte';
import Row from './TableSummaryRow.svelte';
import Cell from './TableSummaryCell.svelte';
import { EXPAND_COLUMN, SELECTION_COLUMN } from './table-columns.engine';
import { SELECTION_ALL, SELECTION_INVERT, SELECTION_NONE } from './table-selection.constants';
import type { TableProps } from './table.types';

// ComponentProps reads the last call signature. Preserve the public array-based props there.
interface TableArraySignature {
  <Row extends object>(internal: unknown, props: TableProps<Row>): ReturnType<typeof TableRoot<Row>>;
}

const Summary: typeof SummaryRoot & { Row: typeof Row; Cell: typeof Cell; } =
  Object.assign(SummaryRoot, { Row, Cell });
const Table: typeof TableRoot & TableArraySignature & {
  Column: typeof Column;
  ColumnGroup: typeof ColumnGroup;
  Summary: typeof Summary;
  SELECTION_COLUMN: typeof SELECTION_COLUMN;
  EXPAND_COLUMN: typeof EXPAND_COLUMN;
  SELECTION_ALL: typeof SELECTION_ALL;
  SELECTION_INVERT: typeof SELECTION_INVERT;
  SELECTION_NONE: typeof SELECTION_NONE;
} = Object.assign(TableRoot, {
  Column, ColumnGroup,
  Summary, SELECTION_COLUMN, EXPAND_COLUMN, SELECTION_ALL, SELECTION_INVERT, SELECTION_NONE
} as const);
// The component name remains simultaneously the type of the instance, as in Table.svelte.
type Table<Row extends object> = TableRoot<Row>;

export default Table;
