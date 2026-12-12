<script lang="ts">
  import { ConfigProvider, Table, Pagination, enUS, type TableColumn } from '@woodger/antd';
  import { tableProducerRows, tableProducerWidth, type TableProducerRow } from '../table-cell-render-producer-driver';

  let { virtual = false }: { virtual?: boolean; } = $props();
  let labelSuffix = $state('');
  const theme = { token: { motion: false } };
  const expandable = { defaultExpandAllRows: true };
  const pagination = { pageSize: 2 };
  const columns: TableColumn<TableProducerRow>[] = [
    {
      key: 'score', title: 'Score', width: 200, fixed: 'start', ellipsis: true,
      dataIndex: ['metrics', 'scores', 0],
      render: {
        /** Distinguishes a missing path, null, false, and a numeric value. */
        render(value, row, index) {
          if (value === null) {
            return [nullLabel, ['/', index, labelSuffix, false, draft]];
          }
          if (typeof value === 'number' || value === false) {
            return value;
          }
          return `missing/${row.key}/${index}`;
        }
      },
      onCell: (row, index) => ({
        'data-producer-column': 'score', 'data-producer-index': index,
        title: row.key === 'missing' ? '' : undefined
      })
    },
    {
      key: 'record', title: 'Record', width: 360,
      render: {
        /** With no dataIndex the value and record refer to the same object. */
        render(value, row, index) {
          return value === row ? `${row.key}/${index}` : 'Unexpected record';
        }
      },
      onCell: (_row, index) => ({
        'data-producer-column': 'record', 'data-producer-index': index
      })
    }
  ];
</script>

{#snippet nullLabel()}<strong data-producer-fragment>Null</strong>{/snippet}
{#snippet draft()}<input aria-label="Score draft" size="6" />{/snippet}
<section id="table-cell-render-producer" style:width={tableProducerWidth + 'px'}>
  <ConfigProvider locale={enUS} {theme}>
    <Table components={{ pagination: Pagination }}
      dataSource={tableProducerRows} {columns} {expandable} {pagination} {virtual}
      scroll={virtual ? { x: 560, y: 280 } : { x: 560 }} />
  </ConfigProvider>
  <button type="button" onclick={() => { labelSuffix = '/updated'; }}>Change cell format</button>
</section>
