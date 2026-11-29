<script lang="ts">
  import { untrack } from 'svelte';
  import { AutoComplete, ConfigProvider, Select } from '@woodger/antd';
  import {
    selectAlignmentCases, selectAlignmentDefaultAnchor, selectAlignmentOptions,
    type SelectAlignmentSettings
  } from './select-alignment-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { alignmentName = query.get('alignment') ?? undefined }: { alignmentName?: string } = $props();
  const sample = untrack(() => selectAlignmentCases.find(entry => entry.name === alignmentName)
    ?? selectAlignmentCases[0]);
  let settings = $state.raw(sample.initial);
  let position = $state.raw(sample.anchor ?? selectAlignmentDefaultAnchor);
  let step = $state(0);
  let host = $state<HTMLDivElement>();

  function update() {
    const action = sample.steps?.[step];
    if (!action) {
      return;
    }
    if (action.type === 'settings') settings = action.value;
    if (action.type === 'move') {
      position = { left: action.left, top: action.top, width: position.width };
    }
    step++;
  }

  function classNames({ props }: { props: SelectAlignmentSettings }) {
    const sameProps = props.placement === settings.placement && props.direction === settings.direction
      && props.popupAlign === settings.popupAlign && props.builtinPlacements === settings.builtinPlacements;

    return {
      root: sameProps ? 'alignment-props-match' : 'alignment-props-mismatch',
      popup: { root: 'select-alignment-popup' }
    };
  }

  function getContainer(trigger: HTMLElement) {
    return host ?? trigger.ownerDocument.body;
  }

  const choice = $derived({
    ...settings,
    classNames,
    options: selectAlignmentOptions,
    showSearch: { filterOption: false as const },
    style: 'width:100%',
    open: true,
    'aria-label': 'Popup alignment',
    getPopupContainer: sample.container ? getContainer : undefined
  });
</script>

<ConfigProvider direction={sample.providerDirection} popupOverflow={sample.popupOverflow}
  theme={{ token: { motion: false } }}>
  <section id="select-alignment-fixture" data-alignment-step={step}>
    <button type="button" onclick={update}>Apply alignment step</button>
    <div class="alignment-anchor" style:left={`${position.left}px`} style:top={`${position.top}px`}
      style:width={`${position.width}px`}>
      {#if sample.family === 'select'}
        <Select {...choice} />
      {:else}
        <AutoComplete {...choice} />
      {/if}
    </div>
    <div class="alignment-host" bind:this={host}></div>
    {#if sample.popupOverflow === 'scroll'}<div class="scroll-space"></div>{/if}
  </section>
</ConfigProvider>

<style>
  .alignment-anchor {
    position: absolute;
  }
  .alignment-host {
    position: absolute;
    left: 52px;
    top: 64px;
    transform: translate(21px, -16px);
  }
  .scroll-space {
    height: 1200px;
  }
</style>
