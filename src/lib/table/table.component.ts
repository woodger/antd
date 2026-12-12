import TableRoot from './TableRoot.svelte';
import { EXPAND_COLUMN, SELECTION_COLUMN } from './table-columns.engine';
import { SELECTION_ALL, SELECTION_INVERT, SELECTION_NONE } from './table-selection.constants';
import type { TableProps } from './table.types';

// ComponentProps reads the last call signature. Preserve the public array-based props there.
interface TableArraySignature {
  <Row extends object>(internal: unknown, props: TableProps<Row>): ReturnType<typeof TableRoot<Row>>;
}

const Table: typeof TableRoot & TableArraySignature & {
  SELECTION_COLUMN: typeof SELECTION_COLUMN;
  EXPAND_COLUMN: typeof EXPAND_COLUMN;
  SELECTION_ALL: typeof SELECTION_ALL;
  SELECTION_INVERT: typeof SELECTION_INVERT;
  SELECTION_NONE: typeof SELECTION_NONE;
} = Object.assign(TableRoot, {
  SELECTION_COLUMN, EXPAND_COLUMN, SELECTION_ALL, SELECTION_INVERT, SELECTION_NONE
} as const);
// The component name remains simultaneously the type of the instance, as in Table.svelte.
type Table<Row extends object> = TableRoot<Row>;

export default Table;
