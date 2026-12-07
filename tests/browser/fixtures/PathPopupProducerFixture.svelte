<script lang="ts">
  import { Cascader, ConfigProvider, TreeSelect, type SelectPopupRender } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import { contentOptions, contentTree } from '../popup/choice-popup-content-driver';
  import { pathPopupPhases, type PathPopupFamily } from '../popup/path-popup-producer-driver';

  let { family, initialOpen = false }: { family: PathPopupFamily; initialOpen?: boolean; } = $props();
  const theme = { token: { motion: false } };
  const calls: string[] = [];
  let index = $state(0);
  let snapshot = $state.raw<string[]>([]);
  let selection = $state.raw<unknown[]>([]);
  let phase = $derived(pathPopupPhases[index]);
  const renderer = { render: produce };
  const shared = $derived({
    'aria-label': 'Path popup producer', showSearch: true, defaultOpen: initialOpen, transitionName: '',
    placeholder: 'Choose a path', style: { width: 250 },
    classNames: { root: 'path-producer-control', popup: { root: 'path-producer-popup' } },
    popupRender: phase === 'default' ? undefined : renderer
  });

  /** Produces the current value with the original menu available for composition. */
  function produce(origin: Snippet): ReturnType<SelectPopupRender> {
    calls.push(phase);
    switch (phase) {
      case 'wrap': return [header, [draft, 0]];
      case 'zero': return 0;
      case 'false': return false;
      case 'null': return null;
      case 'empty-array': return [];
      case 'origin': return origin;
      case 'replace': return 'Replacement';
      default: return undefined;
    }
  }

  /** Records the public value emitted by the original menu. */
  function choose(value: unknown) {
    selection = [...selection, value];
  }
</script>

{#snippet header()}<b data-produced-header>Extra</b>{/snippet}
{#snippet draft(menu: Snippet)}
  <div>
    {@render menu()}
    <input aria-label="Popup draft" value="Seed" />
  </div>
{/snippet}

<section data-path-popup-phase={phase} style:padding="80px" style:width="250px">
  <button type="button" onclick={() => { index += 1; }}>Advance popup renderer</button>
  <button type="button" onclick={() => { snapshot = calls.slice(); }}>Read popup renderer calls</button>
  <button type="button">Outside popup</button>
  <ConfigProvider {theme}>
    {#if family === 'cascader'}
      <Cascader {...shared} options={contentOptions} onChange={choose} />
    {:else}
      <TreeSelect {...shared} treeData={contentTree} virtual={false} onChange={choose} />
    {/if}
  </ConfigProvider>
  <output id="path-popup-producer-calls" hidden>{JSON.stringify(snapshot)}</output>
  <output id="path-popup-producer-selection" hidden>{JSON.stringify(selection)}</output>
</section>
