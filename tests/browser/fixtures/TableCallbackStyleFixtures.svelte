<script lang="ts">
  import { ConfigProvider, Table, type TableColumn } from '@woodger/antd';
  import reference from './ant-design-table-callback-style-reference.json' with { type: 'json' };

  interface Row { key: number; name: string; }

  const query = new URLSearchParams(globalThis.location?.search);
  let { virtual = query.get('virtual') === 'true' }: { virtual?: boolean; } = $props();
  const { settings } = reference;
  const rows = Array.from({ length: 8 }, (_, key) => ({ key, name: 'Row ' + key }));
  const theme = { token: { motion: false } };
  const columns: TableColumn<Row>[] = [{
    key: 'name', dataIndex: 'name', title: 'Name', width: 440,
    render: editor,
    onHeaderCell: () => ({ style: settings.attributes.head, 'data-header-cell-callback': '' }),
    onCell: () => ({ style: settings.attributes.cell, 'data-cell-callback': '' })
  }];
  let phase = $state(0);
  const scroll = $derived(virtual ? { x: 440, y: 180 } : undefined);

  /** Offers a CSS object on the same row as the body semantic styles. */
  function rowProperties() {
    return { style: settings.attributes.row, 'data-row-callback': '' };
  }

  /** Verifies that the native header preserves the caller's attributes and CSS. */
  function headerProperties() {
    return { style: settings.attributes.headerRow, 'data-header-row-callback': '' };
  }
</script>

{#snippet editor(row: Row)}
  <input aria-label={'Editor ' + row.key} defaultValue={row.name} />
{/snippet}

<section id="table-callback-style-fixture">
  <select aria-label="Table callback style phase" bind:value={phase}>
    {#each settings.phases as phase, index (phase)}
      <option value={index}>{index}</option>
    {/each}
  </select>
  <ConfigProvider {theme}>
    <Table {columns} dataSource={rows} {virtual} {scroll} pagination={false}
      onRow={rowProperties} onHeaderRow={headerProperties} styles={settings.phases[phase]} />
  </ConfigProvider>
</section>
