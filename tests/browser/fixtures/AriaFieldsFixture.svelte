<script lang="ts">
  import {
    Breadcrumb, CheckableTag, CheckableTagGroup, ConfigProvider, Drawer, Table, Tag, enUS,
    type AntDesignLocale, type Locale, type TableColumn, type TableElementRenderInfo
  } from '@woodger/antd';
  import { reportFields, reportRows } from './aria-fields';

  let { language = enUS }: { language?: Partial<Locale> | AntDesignLocale } = $props();
  let updated = $state(false);
  const fields = $derived(reportFields(updated));
  const locale = $derived(updated ? { global: { sortable: 'Can sort' } } : undefined);
  const columns = $derived<TableColumn<typeof reportRows[number]>[]>([
    {
      key: 'score', title: 'Score', dataIndex: 'score',
      sorter: (left, right) => left.score - right.score,
      onHeaderCell: () => ({
        ...fields.heading, 'aria-description': 'Local hint', 'aria-sort': 'other'
      }),
      onCell: () => fields.cell
    },
    {
      key: 'id', title: 'ID', dataIndex: 'key',
      onHeaderCell: () => ({ 'aria-description': 'Stable ID', 'aria-sort': 'none' })
    }
  ]);
</script>

{#snippet headerTable({ attributes, children, ref }: TableElementRenderInfo<'table'>)}
  <table {...attributes} {@attach ref}>{@render children()}</table>
{/snippet}

<section id="aria-fields-fixture">
  <ConfigProvider locale={language} theme={{ token: { motion: false } }}>
    <ConfigProvider {locale}>
      <Breadcrumb {...fields.details} items={fields.items} />
      <CheckableTagGroup {...fields.details} role="group" options={['One']} />
      <Tag {...fields.details} id="draft-tag">Draft</Tag>
      <CheckableTag {...fields.details} id="draft-check" checked={false}>Check</CheckableTag>
      <Drawer {...fields.details} aria-label="Details" getContainer={false} forceRender />
      <Table {...fields.details} id="report" role="grid" {columns} dataSource={reportRows}
        onHeaderRow={() => updated ? {} : { 'aria-rowindextext': 'Headings', 'aria-rowindex': 1 }}
        onRow={record => record.key === 1 ? fields.row : {}}
        scroll={{ y: 100 }} pagination={false} showSorterTooltip={false}
        components={{ header: { table: headerTable } }} />
    </ConfigProvider>
  </ConfigProvider>
  <button type="button" id="update-fields" onclick={() => updated = true}>Change report</button>
</section>
