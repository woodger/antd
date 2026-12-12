<script lang="ts">
  import { createRawSnippet } from 'svelte';
  import {
    ConfigProvider, enUS, Table, Pagination, TableFilter, TableSummaryRow, TableSummaryCell,
    type TableColumn, type TablePanelRender, type TableSummaryContentConfig
  } from '@woodger/antd';
  import {
    tablePanelProducerPageSizes, tablePanelProducerRows, type TablePanelProducerProfile,
    type TablePanelProducerRow
  } from '../table-panel-render-producer-driver';

  let { profile }: { profile: TablePanelProducerProfile; } = $props();
  let sorted = $state(false);
  let filtered = $state(false);
  let empty = $state(false);
  let changes = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const virtual = $derived(profile === 'bottom');
  const scroll = $derived(profile === 'inline' ? undefined : { x: 480, y: virtual ? 120 : 190 });
  const columns = $derived<TableColumn<TablePanelProducerRow>[]>([
    { key: 'key', title: 'Key', dataIndex: 'key', width: 200 },
    {
      key: 'score', title: 'Score', dataIndex: 'score', width: 280, showSorterTooltip: false,
      sorter: (left, right) => left.score - right.score,
      sortOrder: sorted ? 'ascend' : null,
      filters: [{ text: 'Even', value: 'even' }],
      filteredValue: filtered ? ['even'] : null,
      onFilter: (_value, row) => row.key % 2 === 0
    }
  ]);
  const title: TablePanelRender<TablePanelProducerRow> = {
    /** Makes zero visible when the current page has no rows. */
    render(data) {
      return data.length ? [titleLabel, [' ', data.map(row => row.key).join(','), ' / ', 0, false]] : 0;
    }
  };
  const footer: TablePanelRender<TablePanelProducerRow> = {
    /** Returns an empty result while retaining the footer panel. */
    render(data) {
      return data.length ? ['Count ', [data.length, false]] : null;
    }
  };
  const summary = $derived<TableSummaryContentConfig<TablePanelProducerRow>>({
    fixed: profile === 'inline' ? undefined : profile,
    /** Places one computed row and a stable authored editor in the same summary. */
    renderContent(data) {
      if (!data.length) {
        return null;
      }

      const keys = data.map(row => row.key).join(',');
      const sum = data.reduce((total, row) => total + row.score, 0);
      const totals = createRawSnippet(() => ({
        render: () => `<tr data-summary-keys="${keys}"><td colspan="2">Total ${sum}</td></tr>`
      }));
      return [totals, [editor, false]];
    }
  });
</script>

{#snippet titleLabel()}<strong>Page</strong>{/snippet}
{#snippet editor()}
  <TableSummaryRow>
    <TableSummaryCell index={0} colSpan={2}><input aria-label="Summary draft" /></TableSummaryCell>
  </TableSummaryRow>
{/snippet}

<section id="table-panel-render-producer" style:width="560px">
  <button type="button" onclick={() => { sorted = true; }}>Sort scores</button>
  <button type="button" onclick={() => { filtered = true; }}>Keep even keys</button>
  <button type="button" onclick={() => { empty = true; }}>Clear rows</button>
  <ConfigProvider locale={enUS} {theme}>
    <Table components={{ pagination: Pagination, filter: TableFilter }}
      dataSource={empty ? [] : tablePanelProducerRows} {columns} {title} {footer} {summary}
      {virtual} {scroll} size="small"
      pagination={{ pageSize: tablePanelProducerPageSizes[profile], showSizeChanger: false }}
      onChange={change => changes.push([change.action, change.pagination.current])} />
  </ConfigProvider>
  <output data-panel-producer-events>{JSON.stringify(changes)}</output>
</section>
