<script lang="ts">
  import {
    ConfigProvider, Pagination, Table, type TableClassNameSlots, type TableColumn
  } from '@woodger/antd';
  import reference from './ant-design-table-style-reference.json' with { type: 'json' };

  interface Row { key: string; text: string; }

  const { settings } = reference;
  const records: Row[] = [{ key: '1', text: 'One' }, { key: '2', text: 'Two' }];
  const columns: TableColumn<Row>[] = [
    { title: 'Name', key: 'text', dataIndex: 'text', render: editor }
  ];
  const classNames: TableClassNameSlots = {
    root: 'sample-root',
    section: 'sample-section',
    content: 'sample-content',
    title: 'sample-title',
    footer: 'sample-footer',
    header: { wrapper: 'sample-head-wrap', row: 'sample-head-row', cell: 'sample-head-cell' },
    body: { wrapper: 'sample-body-wrap', row: 'sample-body-row', cell: 'sample-body-cell' },
    pagination: { root: 'sample-pager-root', item: 'sample-pager-item' }
  };
  const pagerClasses = { root: 'sample-pager-root', item: 'sample-pager-item' };
  const pagination = { ...settings.pager, pageSize: 1, showSizeChanger: false };
  const theme = { token: { motion: false } };
  let phase = $state(0);
  const styles = $derived(settings.phases[phase]);

  /** Supplies the style object after the Table resolves its semantic callback props. */
  function tableStyles() {
    return styles.styles;
  }
</script>

{#snippet editor(row: Row)}
  <input aria-label={'Editor ' + row.key} defaultValue={row.text} />
{/snippet}
{#snippet title()}Header{/snippet}
{#snippet footer()}Summary{/snippet}

<section id="table-style-fixture">
  <select aria-label="Table style phase" bind:value={phase}>
    {#each settings.phases as phase, index (phase)}
      <option value={index}>{index}</option>
    {/each}
  </select>
  <ConfigProvider {theme} table={settings.tableConfig} pagination={settings.paginationConfig}>
    <section id="style-table">
      <Table components={{ pagination: Pagination }}
        {columns} dataSource={records} {classNames} {title} {footer}
        bordered {pagination} style={styles.style} styles={tableStyles} />
    </section>
    <section id="style-pager">
      <Pagination total={65} defaultCurrent={2} showSizeChanger={false}
        showQuickJumper classNames={pagerClasses}
        style={styles.standAloneStyle} styles={styles.standAloneStyles} />
    </section>
  </ConfigProvider>
</section>
