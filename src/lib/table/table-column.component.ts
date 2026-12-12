// Keep the column definition type available under the same name as the declarative view.
import Column from './TableColumn.svelte';
import type { TableColumn as ColumnDefinition } from './table.types';

const TableColumn: typeof Column = Column;
type TableColumn<Row extends object> = ColumnDefinition<Row>;

export default TableColumn;
