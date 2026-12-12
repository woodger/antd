<script lang="ts">
  import {
    ConfigProvider, TreeSelect, enUS, TreeSelectTreeNode, type TreeEventNode,
    type TreeSelectNodeIcon, type TreeSelectProps
  } from '@woodger/antd';

  interface GraphicRow {
    key: string;
    value: string;
    title: string;
    caption: string;
    'data-graphics-row': string;
    isLeaf?: boolean;
    icon?: TreeSelectNodeIcon<GraphicRow>;
    switcherIcon?: TreeSelectNodeIcon<GraphicRow>;
    children?: readonly GraphicRow[];
  }

  let { profile = new URLSearchParams(globalThis.location?.search).get('profile') ?? 'provider' }:
    { profile?: string; } = $props();
  let updated = $state(false);
  let loaded = $state(false);
  let events = $state<unknown[][]>([]);
  const request = Promise.withResolvers<void>();
  const theme = { token: { motion: false } };
  const lazy = $derived(profile.startsWith('lazy'));
  const data = $derived(rows());
  const treeSelect = $derived(profile === 'leaf' ? undefined : {
    switcherIcon: { render: (info: TreeEventNode) => branch('provider ', info) }
  });
  const settings = $derived<TreeSelectProps<string, GraphicRow>>({
    defaultOpen: true, defaultValue: lazy ? undefined : 'first', virtual: false,
    showSearch: { filterTreeNode: false }, treeDefaultExpandedKeys: lazy ? [] : ['a', 'b'],
    treeLine: profile === 'leaf' ? { showLeafIcon: { render: renderLeafLine } } : false,
    treeIcon: true,
    switcherIcon: profile === 'local' ? {
      render: info => branch(updated ? 'updated ' : 'local ', info)
    } : profile === 'results' ? { render: switcherResult } : undefined,
    style: 'width:300px;margin-top:50px',
    onTreeExpand: keys => record('expand', keys),
    onTreeLoad: keys => record('loaded', keys),
    loadData: lazy ? info => {
      record('load', info.key);
      return request.promise;
    } : undefined
  });

  /** Reads the custom data field shared by the indexed Tree rows and source data. */
  function caption(info: TreeEventNode): string {
    return 'caption' in info && typeof info.caption === 'string' ? info.caption : '';
  }

  /** Makes live expansion visible in the glyph without printing the full state object. */
  function branch(label: string, info: TreeEventNode) {
    return [label, [caption(info), ':', info.expanded ? 'open' : 'closed']];
  }

  /** Shows that provider fallback stays distinct from an empty computed result. */
  function switcherResult(info: TreeEventNode) {
    const value = caption(info);
    if (value === 'A') return undefined;
    if (value === 'B') return null;
    if (value === 'N') return false;
    return 0;
  }

  /** Reports the calculated leaf flag in the line graphic. */
  function renderLeafLine(info: TreeEventNode) {
    return caption(info) === 'F' ? ['line ', [caption(info), ':', Number(info.isLeaf)]] : null;
  }

  /** Confirms that data owned by a node is read even during a pending request. */
  function ownSwitcher(info: TreeEventNode<GraphicRow>) {
    return ['own ', [info.caption, ':', info.expanded ? 'open' : 'closed'], ':', Number(info.loading)];
  }

  /** Retains canonical keys and extra row data in both public node sources. */
  function node(value: string, title: string, caption: string, props: Partial<GraphicRow> = {}) {
    return { key: value, value, title, caption, 'data-graphics-row': value, ...props };
  }

  /** Supplies the same rows through treeData or TreeSelectTreeNode. */
  function rows(): GraphicRow[] {
    if (lazy) {
      return [node('wait', 'Wait', 'W', {
        isLeaf: false,
        switcherIcon: profile === 'lazy-own' ? { render: ownSwitcher } : undefined,
        children: loaded ? [node('later', 'Later', 'L', { isLeaf: true })] : undefined
      })];
    }

    const own = profile === 'data' || profile === 'declarations';
    const first = node('first', 'First', 'F', {
      isLeaf: true,
      ...(own ? {
        icon: { render: info => ['icon ', [info.caption, ':', Number(info.selected)]] },
        switcherIcon: { render: info => ['leaf ', [info.caption, ':', Number(info.isLeaf)]] }
      } : {})
    });
    const visible = [
      node('a', 'Alpha', 'A', { children: [first], switcherIcon: own ? { render: () => false } : undefined }),
      node('b', 'Beta', 'B', {
        children: [node('second', 'Second', 'S', { isLeaf: true })],
        switcherIcon: own ? { render: ownSwitcher } : undefined
      })
    ];

    if (profile === 'results') {
      visible.push(node('nil', 'Nil', 'N', { children: [node('third', 'Third', 'T')] }));
      visible.push(node('zero', 'Zero', 'Z', { children: [node('fourth', 'Fourth', 'Q')] }));
    }
    return visible;
  }

  /** Records request and expansion order without using the renderer's reactive reads. */
  function record(name: string, payload: unknown) {
    events = [...events, [name, payload]];
  }

  /** Supplies the lazy branch and completes its existing request. */
  function complete() {
    loaded = true;
    request.resolve();
  }
</script>

{#snippet declarations(rows: readonly GraphicRow[])}
  {#each rows as { children, ...row } (row.key)}
    <TreeSelectTreeNode {...row}>
      {@render declarations(children ?? [])}
    </TreeSelectTreeNode>
  {/each}
{/snippet}

<section id="tree-select-graphics-fixture">
  <ConfigProvider {theme} {treeSelect} locale={enUS}>
    {#if profile === 'declarations'}
      <TreeSelect {...settings}>
        {@render declarations(data)}
      </TreeSelect>
    {:else}<TreeSelect {...settings} treeData={data} />{/if}
  </ConfigProvider>
  <button type="button" onclick={() => { updated = true; }}>Update renderer</button>
  <button type="button" onclick={complete}>Resolve branch</button>
  <output data-graphics-events>{JSON.stringify(events)}</output>
</section>
