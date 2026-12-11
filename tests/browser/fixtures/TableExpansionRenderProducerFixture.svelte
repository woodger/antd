<script lang="ts">
  import { createRawSnippet, type Snippet } from 'svelte';
  import {
    ConfigProvider, enUS, Table, type TableColumn, type TableConfig, type TableExpandable,
    type TableExpandIconInfo, type TableExpandIconRender, type TableKey
  } from '@woodger/antd';
  import {
    expansionProducerPrefix, expansionProducerRows, expansionProducerTree,
    type ExpansionProducerProfile, type ExpansionProducerRow
  } from '../table-expansion-render-producer-driver';

  let { profile }: { profile: ExpansionProducerProfile; } = $props();
  let useLocal = $state(false);
  let keys = $state<TableKey[]>([]);
  let events = $state<unknown[][]>([]);
  let toggleSecond: TableExpandIconInfo['onExpand'] | undefined;
  const columns: TableColumn<ExpansionProducerRow>[] = [{ key: 'key', title: 'Key', dataIndex: 'key' }];
  const theme = { token: { motion: false } };
  const virtual = $derived(profile === 'virtual');

  /** Reads the current icon parameters while leaving the original control in charge of its events. */
  function iconParts(info: TableExpandIconInfo, origin: Snippet, owner: 'provider' | 'local') {
    const key = 'key' in info.record ? info.record.key : undefined;
    if (typeof key !== 'string') {
      return origin;
    }

    const label = [owner, info.prefixCls, key, Number(info.expanded), Number(info.expandable)].join('/');
    const marker = createRawSnippet(() => ({
      render: () => `<small data-produced-expand>${label}</small>`
    }));
    if (key === 'b' && owner === 'local') {
      toggleSecond = info.onExpand;
      return [marker, [secondToggle, false]];
    }
    return [marker, [origin, false]];
  }

  const localIcon: TableExpandIconRender<ExpansionProducerRow> = {
    render: (info, origin) => iconParts(info, origin, 'local')
  };
  const table: TableConfig = {
    expandable: { expandIcon: { render: (info, origin) => iconParts(info, origin, 'provider') } }
  };
  const expandable = $derived<TableExpandable<ExpansionProducerRow>>({
    expandIcon: useLocal ? localIcon : undefined,
    expandedRowRender: profile === 'tree' ? undefined : {
      /** Distinguishes a zero result, an empty result, and an authored editor. */
      render(row, index, indent, expanded) {
        if (row.key === 'b') return 0;
        if (row.key === 'c') return null;
        return [detailLabel, [' ', `${row.key}/${index}/${indent}/${Number(expanded)}`, draft, false]];
      }
    },
    rowExpandable: row => row.key !== 'blocked',
    expandedRowClassName: row => 'producer-detail-' + row.key,
    forceRender: profile === 'retained',
    expandRowByClick: true,
    expandedRowKeys: keys,
    onExpand: (expanded, row) => events.push(['expand', expanded, row.key]),
    onExpandedRowsChange: next => {
      events.push(['keys', next]);
      keys = next;
    }
  });
</script>

{#snippet detailLabel()}<strong>Detail</strong>{/snippet}
{#snippet draft()}<input aria-label="Detail draft" />{/snippet}
{#snippet secondToggle()}<button type="button" aria-label="Toggle b" aria-expanded={keys.includes('b')}
  data-authored-expand onclick={event => toggleSecond?.(event)}></button>{/snippet}

<section id="table-expansion-render-producer">
  <button type="button" onclick={() => { useLocal = true; }}>Use local renderer</button>
  <ConfigProvider locale={enUS} {theme} {table}>
    <Table dataSource={profile === 'tree' ? expansionProducerTree : expansionProducerRows}
      {columns} {expandable} {virtual} size="small" pagination={false} prefixCls={expansionProducerPrefix}
      scroll={virtual ? { x: 460, y: 300 } : undefined}
      onRow={row => ({ onclick: () => events.push(['row', row.key]) })} />
  </ConfigProvider>
  <output data-expansion-producer-events>{JSON.stringify(events)}</output>
</section>
