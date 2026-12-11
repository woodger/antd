<script lang="ts">
  import { ConfigProvider, enUS, Table, type TableColumn, type TableRowSelection } from '@woodger/antd';
  import {
    selectionProducerHeader, selectionProducerRows, type SelectionProducerProfile,
    type SelectionProducerRow
  } from '../table-selection-render-producer-driver';

  let { profile }: { profile: SelectionProducerProfile; } = $props();
  const columns: TableColumn<SelectionProducerRow>[] = [
    Table.SELECTION_COLUMN, { key: 'key', title: 'Name', dataIndex: 'key' }
  ];
  const virtual = $derived(profile === 'virtual-tree');
  const nested = $derived(profile === 'tree' || virtual);
  const dataSource = $derived(selectionProducerRows[profile]);
  const expandable = { defaultExpandAllRows: true };
  const theme = { token: { motion: false } };
  let events = $state<unknown[][]>([]);

  /** Records owner and control callbacks in their dispatch order. */
  function record(...event: unknown[]) {
    events.push(event);
  }

  const rowSelection = $derived<TableRowSelection<SelectionProducerRow>>({
    type: profile === 'radio' ? 'radio' : 'checkbox',
    checkStrictly: !nested,
    hideSelectAll: nested,
    columnWidth: 166,
    columnTitle: {
      /** Exposes the original checkbox or an empty or numeric header result. */
      render(checkbox) {
        if (profile === 'empty') {
          return null;
        }
        if (profile === 'radio') {
          return checkbox ? 'Unexpected checkbox' : 0;
        }
        return [titleLabel, [' ', 0, checkbox]];
      }
    },
    renderCell: {
      /** Carries the original input into a nested value and keeps empty results empty. */
      render(checked, row, index, origin) {
        if (row.key === 'hidden') return null;
        if (row.key === 'zero') return 0;
        if (row.key === 'false') return false;
        return [rowLabel, [' ', `${row.key}/${index}/${Number(checked)}`, origin]];
      }
    },
    getCheckboxProps: row => ({
      'aria-label': `Choose ${row.key}`,
      disabled: row.disabled,
      onChange: event => record('input', row.key, event.target.checked)
    }),
    getTitleCheckboxProps: () => ({
      'aria-label': selectionProducerHeader,
      onChange: event => record('header', event.target.checked)
    }),
    onSelect: (row, checked) => record('select', row.key, checked),
    onChange: (keys, rows, { type }) => record('change', type, keys, rows.map(row => row.key)),
    onCell: (_row, index) => ({ 'data-selection-producer': index })
  });
</script>

{#snippet titleLabel()}<strong>Page</strong>{/snippet}
{#snippet rowLabel()}<em>Row</em>{/snippet}

<section id="table-selection-render-producer">
  <ConfigProvider locale={enUS} {theme}>
    <Table {dataSource} {columns} {rowSelection} {expandable} {virtual} size="small" pagination={false}
      scroll={virtual ? { x: 480, y: 330 } : undefined}
      onRow={row => ({ onclick: () => record('row', row.key) })} />
  </ConfigProvider>
  <output data-selection-producer-events>{JSON.stringify(events)}</output>
</section>
