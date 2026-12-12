<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { AutoComplete, ConfigProvider, Select } from '@woodger/antd';
  import { selectMotionCases, selectMotionOptions } from './select-popup-motion-cases';
  import { treeSelectMotionCss } from './tree-select-motion-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { caseName = query.get('motion') ?? undefined, initiallyOpen }: {
    caseName?: string; initiallyOpen?: boolean
  } = $props();
  const sample = untrack(() => selectMotionCases.find(entry => entry.name === caseName)
    ?? selectMotionCases[0]);
  let open = $state(untrack(() => initiallyOpen ?? sample.initialOpen ?? false));
  let transitionName = $state(sample.transitionName);
  let portal = $state<HTMLDivElement>();
  let requests = $state<boolean[]>([]);
  const theme = sample.motion === undefined ? undefined : { token: { motion: sample.motion } };

  function getContainer(trigger: HTMLElement) {
    return portal ?? trigger.ownerDocument.body;
  }

  function renderPopup(origin: Snippet) {
    return [origin, draft];
  }

  function changeOpen(next: boolean) {
    requests.push(next);
    open = next;
  }

  const choiceProps = $derived({
    animation: sample.animation,
    transitionName,
    prefixCls: sample.localPrefix,
    options: sample.empty ? [] : selectMotionOptions,
    'aria-label': 'Popup motion query',
    style: 'width:100%',
    showSearch: { filterOption: false as const },
    open,
    onOpenChange: changeOpen,
    popupRender: sample.draft ? renderPopup : undefined,
    classNames: { popup: { root: 'motion-audit-popup' } },
    getPopupContainer: sample.portal ? getContainer : undefined
  });
</script>

<style>
  .motion-anchor {
    position: absolute;
    left: 140px;
    top: 320px;
    width: 240px;
  }
  .motion-popup-host {
    position: absolute;
    left: 20px;
    top: 100px;
  }
</style>

<svelte:head>{@html `<style>${treeSelectMotionCss}</style>`}</svelte:head>

{#snippet draft()}
  <input data-motion-draft aria-label="Panel draft" defaultValue="Initial draft" />
{/snippet}

<ConfigProvider prefixCls={sample.prefix} {theme}>
  <section id="select-popup-motion-fixture" data-select-motion-case>
    <button type="button" data-select-motion-open onclick={() => { open = true; }}>Open</button>
    <button type="button" data-select-motion-close onclick={() => { open = false; }}>Close</button>
    <button type="button" data-select-motion-rename
      onclick={() => { transitionName = 'audit-replaced'; }}>Rename transition</button>
    <div class="motion-anchor">
      {#if sample.family === 'select'}
        <Select {...choiceProps} placement={sample.placement} />
      {:else}
        <AutoComplete {...choiceProps} />
      {/if}
    </div>
    <div class="motion-popup-host" bind:this={portal}></div>
    <output>{JSON.stringify(requests)}</output>
  </section>
</ConfigProvider>
