<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, enUS, Table, TableFilter, type RenderEmptyContent, type TableColumn
  } from '@woodger/antd';
  import {
    tableEmptyProducerRows, type TableEmptyProducerProfile
  } from '../table-empty-producer-driver';

  type Row = typeof tableEmptyProducerRows[number];
  let { profile = { pending: true }, observed, own = false }: {
    profile?: TableEmptyProducerProfile;
    observed?: string[];
    own?: boolean;
  } = $props();
  let content = $state(untrack(() => profile.content ?? 'rich'));
  let dataset = $state(untrack(() => profile.dataset));
  let spinning = $state(untrack(() => profile.pending ?? false));
  let filtered = $state(untrack(() => profile.filtered ?? false));
  let label = $state('Empty result');
  const theme = { token: { motion: false } };
  const dataSource = $derived(dataset === 'rows' ? tableEmptyProducerRows
    : dataset === 'empty' ? [] : undefined);
  const columns = $derived<TableColumn<Row>[]>([{
    key: 'name', title: 'Name', dataIndex: 'name',
    filters: [{ text: 'No records', value: 'none' }],
    filteredValue: filtered ? ['none'] : null,
    onFilter: (value, row) => row.name === value
  }]);

  const producer = {
    /** Uses the current label while returning the same editor snippet on each render. */
    render(...args: []): RenderEmptyContent {
      observed?.push(`local:${args.length}`);
      if (content === 'zero') return 0;
      if (content === 'blank') return undefined;
      return [label, [' ', 0, editor, false]];
    }
  };
</script>

{#snippet editor()}<input aria-label="Empty draft" defaultValue="Initial draft" />{/snippet}
{#snippet ownEmpty()}Own empty{/snippet}

<section id="table-empty-producer">
  <ConfigProvider locale={enUS} {theme} renderEmpty={name => {
    observed?.push(`provider:${name}`);
    return `Shared ${name}`;
  }}>
    <Table components={{ filter: TableFilter }}
      {dataSource} {columns} loading={{ spinning }} pagination={false}
      locale={{ emptyText: content === 'provider' ? undefined : producer }}
      empty={own ? ownEmpty : undefined} />
  </ConfigProvider>
  <button type="button" onclick={() => { spinning = false; }}>Finish loading</button>
  <button type="button" onclick={() => { label = 'Renamed result'; }}>Rename empty result</button>
  <button type="button" onclick={() => { dataset = 'rows'; }}>Show records</button>
  <button type="button" onclick={() => { filtered = true; }}>Exclude records</button>
  <button type="button" onclick={() => { content = 'zero'; }}>Show zero</button>
  <button type="button" onclick={() => { content = 'blank'; }}>Leave blank</button>
  <button type="button" onclick={() => { content = 'provider'; }}>Use shared empty</button>
</section>
