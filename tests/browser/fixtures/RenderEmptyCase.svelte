<script lang="ts">
  import {
    ConfigProvider, Select, TreeSelect, Cascader, CascaderPanel, Transfer,
    Mentions, Table, TableFilter, AutoComplete, enUS
  } from '@woodger/antd';
  import type {
    RenderEmptyComponent, RenderEmptyContent, RenderEmptyHandler, TableColumn
  } from '@woodger/antd';

  export interface RenderEmptySample {
    name: string;
    component: RenderEmptyComponent | 'CascaderPanel' | 'AutoComplete';
    renderer: string;
    local?: string;
    nested?: string;
  }

  let { sample, alternate = false, suffix = '', observed, prefixCls, nestedPrefixCls }: {
    sample: RenderEmptySample;
    alternate?: boolean;
    suffix?: string;
    observed?: (RenderEmptyComponent | undefined)[];
    prefixCls?: string;
    nestedPrefixCls?: string;
  } = $props();
  let count = $state(0);
  let local = $derived(resolveLocalEmpty(sample.local));
  const columns: TableColumn<{ id: string; name: string; }>[] = [
    { key: 'name', title: 'Name', dataIndex: 'name' }
  ];
  const filterColumns = [{ ...columns[0], filters: [] }];
  const rows = [{ id: 'row', name: 'Row' }];

  /** Gives each local override the same node shape as the React capture. */
  function resolveLocalEmpty(mode: string | undefined): RenderEmptyContent {
    switch (mode) {
      case 'null': return null;
      case 'zero': return 0;
      case 'empty': return '';
      case 'false': return false;
      case 'true': return true;
      case 'text': return 'Local empty';
      case 'snippet': return localContent;
      case 'array': return ['Local start|', [0, false, null, localContent], '|end'];
      case 'empty-array': return [];
      default: return undefined;
    }
  }

  function produce(component?: RenderEmptyComponent): RenderEmptyContent {
    observed?.push(component);
    const mode = sample.renderer;

    if (mode === 'undefined') {
      return undefined;
    }
    if (mode === 'null') {
      return null;
    }
    if (mode === 'false') {
      return false;
    }
    if (mode === 'zero') {
      return 0;
    }
    if (mode === 'empty') {
      return '';
    }
    if (mode === 'true') {
      return true;
    }
    if (mode === 'empty-array') {
      return [];
    }
    if (mode === 'snippet') {
      return globalContent;
    }
    if (mode === 'array') {
      return component === 'Transfer'
        ? ['Global Transfer left', ['Global Transfer right|', 0, globalContent]]
        : [`Global ${component}|`, [0, false, null, globalContent], '|end'];
    }

    return `Global ${component}${suffix}`;
  }
  const second: RenderEmptyHandler = component => produce(component);
  const nested: RenderEmptyHandler = component => sample.nested === 'false'
    ? false : `Nested ${component}`;
</script>

{#snippet globalContent()}<span data-render-empty-custom>Global custom</span><button
  type="button" onclick={() => count++}>Empty global action {count}</button><input
  aria-label="Empty global draft" value="Fresh global draft" />{/snippet}
{#snippet localContent()}<span data-render-empty-local>Local custom</span>{/snippet}

<ConfigProvider {prefixCls} theme={{ cssVar: { key: 'render-empty-source-scope' } }} locale={enUS}
  renderEmpty={sample.renderer === 'absent' ? undefined : alternate ? second : produce}>
  <ConfigProvider prefixCls={nestedPrefixCls} renderEmpty={sample.nested ? nested : undefined}>
    <div data-render-empty-frame data-render-empty-component={sample.component} style="width:300px">
      {#if sample.component === 'Select'}<Select options={[]} notFoundContent={local}
        aria-label="Empty Select" />
      {:else if sample.component === 'TreeSelect'}<TreeSelect treeData={[]} defaultOpen
        notFoundContent={local} aria-label="Empty TreeSelect" />
      {:else if sample.component === 'Cascader'}<Cascader options={[]} defaultOpen
        notFoundContent={local} aria-label="Empty Cascader" />
      {:else if sample.component === 'CascaderPanel'}<CascaderPanel options={[]}
        notFoundContent={local} />
      {:else if sample.component === 'Transfer'}<Transfer dataSource={[]}
        locale={sample.local ? { notFoundContent: local } : undefined} />
      {:else if sample.component === 'Mentions'}<Mentions options={[]}
        notFoundContent={local} aria-label="Empty Mentions" />
      {:else if sample.component === 'Table'}<Table dataSource={[]} {columns} rowKey="id"
        pagination={false} empty={sample.local === 'snippet' ? localContent : undefined} />
      {:else if sample.component === 'Table.filter'}<Table components={{ filter: TableFilter }}
        dataSource={rows}
        columns={filterColumns} rowKey="id" mode="server" pagination={false} />
      {:else}<AutoComplete options={[]} defaultOpen notFoundContent={local}
        aria-label="Empty AutoComplete" />{/if}
    </div>
  </ConfigProvider>
</ConfigProvider>
