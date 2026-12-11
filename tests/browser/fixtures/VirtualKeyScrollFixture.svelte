<script lang="ts">
  // Drives requests by public refs while the owner changes its records.
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Select, Table, Tree,
    type SelectFlattenOption, type SelectRef, type TableColumn, type TableRef, type TreeRef
  } from '@woodger/antd';
  import {
    type VirtualKey, type VirtualKeyRow, type VirtualKeyScrollProfile, virtualKeyScrollHeight,
    virtualKeyScrollOffset, virtualKeyScrollRows, virtualKeyScrollStart, virtualKeyScrollTarget
  } from '../virtual-key-scroll-driver';

  let { profile }: { profile: VirtualKeyScrollProfile } = $props();
  let rows = $state.raw(untrack(() => virtualKeyScrollRows(profile)));
  let table = $state<TableRef>();
  let tree = $state<TreeRef>();
  let select = $state<SelectRef>();
  let reorderPending = false;
  const columns: TableColumn<VirtualKeyRow>[] = [
    { key: 'title', dataIndex: 'title', title: 'Record' }
  ];

  /** Moves the target during the alignment that first mounts its row. */
  function onMounted(element: HTMLElement) {
    if (!reorderPending) {
      return;
    }
    const target = virtualKeyScrollTarget(profile);
    if ('key' in target && element.dataset.virtualProbeKey === String(target.key)) {
      reorderPending = false;
      rows = virtualKeyScrollRows(profile, true);
    }
  }

  /** Starts both captures from the same absolute scroll position. */
  function setInitialPosition() {
    (table ?? tree ?? select)?.scrollTo({ top: virtualKeyScrollStart });
  }

  /** Issues the request before the synchronous owner update or before the mount callback. */
  function request() {
    const target = virtualKeyScrollTarget(profile);
    const offset = virtualKeyScrollOffset;
    reorderPending = profile.change === 'reorder';
    if (profile.component === 'table') {
      table?.scrollTo({ ...target, align: 'start', offset });
    }
    else {
      (tree ?? select)?.scrollTo({ ...target, align: 'top', offset });
    }

    if (profile.change !== 'reorder') {
      rows = virtualKeyScrollRows(profile, true);
    }
  }
</script>

{#snippet marker(row: VirtualKeyRow)}
  <span data-virtual-probe-key={row.key} {@attach onMounted}>{row.title}</span>
{/snippet}

{#snippet optionRender(option: SelectFlattenOption<VirtualKey, VirtualKeyRow>)}
  {@render marker(option.data)}
{/snippet}

<button type="button" onclick={setInitialPosition}>Set initial position</button>
<button type="button" onclick={request}>Request scroll and update</button>
<ConfigProvider theme={{ token: { motion: false } }}>
  {#if profile.component === 'table'}
    <Table bind:this={table} dataSource={rows} rowKey="key" {columns} virtual pagination={false}
      scroll={{ x: 520, y: virtualKeyScrollHeight }} />
  {:else if profile.component === 'tree'}
    <Tree bind:this={tree} treeData={rows} height={virtualKeyScrollHeight} titleRender={marker} />
  {:else}
    <Select bind:this={select} open options={rows} listHeight={virtualKeyScrollHeight}
      style="width: 240px" {optionRender} />
  {/if}
</ConfigProvider>
