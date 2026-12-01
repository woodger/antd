import type { HTMLAttributes } from 'svelte/elements';
import type {
  TableCellCallbackProps, TableColumn, TableColumnsType, TableProps, TableRowCallbackProps,
  TableRowProps
} from '@woodger/antd';

interface Person { key: number; name: string; }
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type Events = HTMLAttributes<HTMLTableRowElement>;

export type TableRowAttributeContracts = [
  Assert<Equal<NonNullable<TableProps<Person>['onRow']>,
    (record: Person, index: number) => TableRowCallbackProps | void>>,
  Assert<Equal<NonNullable<TableProps<Person>['onHeaderRow']>,
    (columns: TableColumnsType<Person>, index: number) => TableRowCallbackProps | void>>,
  Assert<Equal<NonNullable<TableColumn<Person>['onCell']>,
    (record: Person, index: number) => TableCellCallbackProps | void>>,
  Assert<Equal<NonNullable<TableColumn<Person>['onHeaderCell']>,
    (column: TableColumn<Person>) => TableCellCallbackProps | void>>,
  Assert<Equal<TableRowProps['onclick'], Events['onclick']>>,
  Assert<Equal<TableRowProps['onkeydown'], Events['onkeydown']>>,
  Assert<Equal<TableRowProps['style'], Events['style']>>,
  Assert<TableRowProps extends TableRowCallbackProps ? true : false>,
  Assert<{ opacity: number; } extends TableRowCallbackProps['style'] ? true : false>,
  Assert<{ paddingInline: number; } extends TableCellCallbackProps['style'] ? true : false>
];
