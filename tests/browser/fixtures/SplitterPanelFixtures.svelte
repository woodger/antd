<script lang="ts">
  import { untrack } from 'svelte';
  import { Splitter, type SplitterPanelProps } from '@woodger/antd';

  type Source = 'panels' | 'positions' | 'items' | 'empty';
  interface Definition {
    id: 'alpha' | 'beta';
    defaultSize?: string;
    min: number;
    destroyOnHidden: boolean;
  }
  interface PanelEvent {
    event: 'start' | 'resize' | 'end' | 'collapse';
    sizes: number[];
    collapsed?: boolean[];
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const requestedSource = query.get('source');
  let {
    source = requestedSource === 'items' || requestedSource === 'positions'
      ? requestedSource : 'panels',
    controlled = query.has('controlled'),
    nested = false
  }: { source?: Source; controlled?: boolean; nested?: boolean; } = $props();
  const definitions: Definition[] = [
    { id: 'alpha', defaultSize: '30%', min: 120, destroyOnHidden: false },
    { id: 'beta', min: 90, destroyOnHidden: true }
  ];
  let useItems = $state(untrack(() => source === 'items'));
  let reordered = $state(false);
  let accepted = $state(false);
  let sizes = $state.raw([180, 420]);
  let events = $state.raw<PanelEvent[]>([]);
  let nativeElement = $state<HTMLDivElement>();
  const order = $derived(reordered ? definitions.toReversed() : definitions);
  const items = $derived.by(() => {
    if (source === 'empty') {
      return [];
    }
    if (!useItems) {
      return undefined;
    }

    return order.map((panel, index) => {
      const props = panelProps(panel, index);
      return {
        ...props,
        class: `${props.class} array-panel`,
        children: panel.id === 'alpha' ? alpha : beta
      };
    });
  });

  function panelProps(panel: Definition, index: number): Omit<SplitterPanelProps, 'children'> {
    const { id, ...props } = panel;
    const background = index ? 'rgb(232, 238, 247)' : 'rgb(245, 246, 248)';
    return {
      ...props,
      class: `declared-panel-${id}`,
      style: `background-color:${background}`,
      collapsible: true,
      size: controlled ? sizes[index] : undefined
    };
  }

  function log(event: PanelEvent['event'], values: number[], collapsed?: boolean[]) {
    const pixels = values.map(value => Math.round(value * 1000) / 1000);
    events = [...events, { event, sizes: pixels, ...(collapsed ? { collapsed } : {}) }];
  }

  function resize(values: number[]) {
    log('resize', values);
    if (controlled && accepted) {
      sizes = values;
    }
  }
</script>

{#snippet content(panel: Definition)}
  {@const label = panel.id === 'alpha' ? 'Alpha' : 'Beta'}
  <strong data-declared-label={panel.id}>{label}</strong>
  <input aria-label={`${label} editor`} defaultValue={`${label} draft`} />
  {#if nested && panel.id === 'alpha'}
    <Splitter class="nested-splitter">
      <Splitter.Panel defaultSize="25%">Inner start</Splitter.Panel>
      <Splitter.Panel>Inner end</Splitter.Panel>
    </Splitter>
  {/if}
{/snippet}

{#snippet alpha()}
  {@render content(definitions[0])}
{/snippet}

{#snippet beta()}
  {@render content(definitions[1])}
{/snippet}

<section id="splitter-panels-fixture">
  <button type="button" onclick={() => { reordered = true; }}>Reverse panels</button>
  <button type="button" onclick={() => { accepted = true; }}>Accept resize</button>
  <button type="button" onclick={() => { useItems = true; }}>Use items</button>
  <button type="button" onclick={() => { useItems = false; }}>Use declarations</button>
  <Splitter
    {items}
    class="declared-splitter"
    style="
      width: 600px;
      height: 120px;
    "
    destroyOnHidden
    bind:nativeElement
    classNames={({ props }) => ({
      root: [
        `splitter-input-${props.items?.length ?? 0}`, props.children && 'splitter-has-children'
      ].filter(Boolean).join(' ')
    })}
    onResizeStart={values => log('start', values)}
    onResize={resize}
    onResizeEnd={values => log('end', values)}
    onCollapse={(collapsed, values) => log('collapse', values, collapsed)}
  >
    {#each order as panel, index (source === 'positions' ? index : panel.id)}
      <Splitter.Panel {...panelProps(panel, index)}>
        {@render content(panel)}
      </Splitter.Panel>
    {/each}
  </Splitter>
  <output aria-label="Panel events">{JSON.stringify(events)}</output>
  <output aria-label="Panel ref">{nativeElement?.tagName ?? ''}</output>
</section>
