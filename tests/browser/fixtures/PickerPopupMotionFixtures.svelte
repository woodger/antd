<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { untrack } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker } from '@woodger/antd';
  import {
    pickerMotionDate, pickerMotionEndDate, pickerMotionProps, pickerPopupMotionCases
  } from './picker-popup-motion-cases';
  import { treeSelectMotionCss } from './tree-select-motion-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { caseName = query.get('motion') ?? undefined, initiallyOpen }: {
    caseName?: string; initiallyOpen?: boolean
  } = $props();
  const sample = untrack(() => pickerPopupMotionCases.find(entry => entry.name === caseName)
    ?? pickerPopupMotionCases[0]);
  const initialDate = dayjs(pickerMotionDate);
  const initialRange: [Dayjs, Dayjs] = [initialDate, dayjs(pickerMotionEndDate)];
  let open = $state(untrack(() => initiallyOpen ?? sample.initialOpen ?? false));
  let name = $state(sample.transitionName);
  let host = $state<HTMLDivElement>();
  let requests = $state<boolean[]>([]);
  const theme = sample.motion === undefined ? undefined : { token: { motion: sample.motion } };

  function getContainer(trigger: HTMLElement) {
    return host ?? trigger.ownerDocument.body;
  }

  function changeOpen(next: boolean) {
    requests.push(next);
    open = next;
  }

  const pickerProps = $derived({
    ...pickerMotionProps(sample, name),
    prefixCls: sample.prefixCls,
    open,
    placement: sample.placement,
    onOpenChange: changeOpen,
    classNames: { popup: { root: 'motion-audit-popup' } },
    renderExtraFooter: sample.draft ? draft : undefined,
    getPopupContainer: sample.portal ? getContainer : undefined
  });
</script>

<svelte:head>{@html `<style>${treeSelectMotionCss}</style>`}</svelte:head>

{#snippet draft()}
  <input data-motion-draft aria-label="Picker footer draft" defaultValue="Initial draft" />
{/snippet}

<ConfigProvider prefixCls={sample.rootPrefix} {theme}>
  <section id="picker-motion-fixture" data-picker-motion-case>
    <button type="button" data-picker-motion-open onclick={() => { open = true; }}>Open</button>
    <button type="button" data-picker-motion-close onclick={() => { open = false; }}>Close</button>
    <button type="button" data-picker-motion-rename
      onclick={() => { name = 'audit-replaced'; }}>Rename transition</button>
    <div class="motion-anchor">
      {#if sample.family === 'date'}
        <DatePicker {...pickerProps} defaultValue={initialDate} />
      {:else if sample.family === 'range'}
        <RangePicker {...pickerProps} defaultValue={initialRange} />
      {:else if sample.family === 'time'}
        <TimePicker {...pickerProps} defaultValue={initialDate} />
      {:else}
        <TimeRangePicker {...pickerProps} defaultValue={initialRange} />
      {/if}
    </div>
    <div class="motion-popup-host" bind:this={host}></div>
    <output>{JSON.stringify(requests)}</output>
  </section>
</ConfigProvider>

<style>
  .motion-anchor {
    position: absolute;
    left: 140px;
    top: 390px;
  }
  .motion-popup-host {
    position: absolute;
    left: 32px;
    top: 60px;
  }
</style>
