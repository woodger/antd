// Shared input for React and Svelte SSR. Frozen source rows expose accidental writes to owner data.
import type { TableColumn } from '@woodger/antd';

interface Row {
  key: number;
  name: string;
  group: string;
  meta: { visible: boolean };
}

/** Tracks which predicates share a record and which ones receive a fresh shallow copy. */
export function createFilterRecords() {
  const dataSource: Row[] = ['a', 'b', 'c', 'a'].map((group, key) =>
    Object.freeze({ key, name: `row-${key}`, group, meta: { visible: key !== 1 } }));
  const seen = new Map<Row, number>();
  const calls: unknown[][] = [];

  /** Each object gets one ID, even when the first criterion tries two values. */
  function observe(value: unknown, row: Row) {
    const source = dataSource[row.key];
    if (!seen.has(row)) seen.set(row, seen.size);

    calls.push([value, row.name, seen.get(row), row === source, row.meta === source.meta]);
  }

  const columns: TableColumn<Row>[] = [
    {
      key: 'group', dataIndex: 'group', title: 'Group',
      filters: [{ text: 'A', value: 'a' }, { text: 'B', value: 'b' }],
      filteredValue: ['a', 'b'],
      // The next column should see this edit while the frozen source stays intact.
      onFilter(value, row) {
        observe(value, row);
        if (row.group !== value) return false;

        row.name = `accepted-${row.key}`;
        return true;
      }
    },
    {
      key: 'name', dataIndex: 'name', title: 'Name',
      filters: [{ text: 'Visible', value: true }],
      filteredValue: [true],
      // The second column only visits survivors of the first pass.
      onFilter(value, row) {
        observe(value, row);
        return row.meta.visible === value;
      }
    }
  ];

  return { columns, dataSource, calls };
}

/** Reads the final cell values independently of framework markers and wrapper elements. */
export function visibleFilterRecords(markup: string) {
  return markup.match(/accepted-\d+/g) ?? [];
}
