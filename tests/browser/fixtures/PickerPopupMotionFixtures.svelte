<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { untrack, type Snippet } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker } from '@woodger/antd';
  import {
    pickerMotionDate, pickerMotionEndDate, pickerMotionProps, pickerPopupMotionCases,
    pickerPopupRetentionCases
  } from './picker-popup-motion-cases';
  import { treeSelectMotionCss } from './tree-select-motion-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { caseName = query.get('motion') ?? undefined, initiallyOpen }: {
    caseName?: string; initiallyOpen?: boolean
  } = $props();
  const sample = untrack(() => [...pickerPopupMotionCases, ...pickerPopupRetentionCases]
    .find(entry => entry.name === caseName) ?? pickerPopupMotionCases[0]);
  const retained = pickerPopupRetentionCases.includes(sample);
  const recordHooks = retained && query.has('closed-hooks');
  const inForm = retained && query.has('form');
  const initialDate = dayjs(pickerMotionDate);
  const initialRange: [Dayjs, Dayjs] = [initialDate, dayjs(pickerMotionEndDate)];
  const nextDate = dayjs('2024-08-21 18:44:35');
  const nextRange: [Dayjs, Dayjs] = [nextDate, dayjs('2024-08-29 20:36:40')];
  let open = $state(untrack(() => initiallyOpen ?? sample.initialOpen ?? false));
  let mounted = $state(true);
  let updated = $state(false);
  const singleValue = $derived(retained ? { value: updated ? nextDate : initialDate }
    : { defaultValue: initialDate });
  const rangeValue = $derived(retained ? { value: updated ? nextRange : initialRange }
    : { defaultValue: initialRange });
  let name = $state(sample.transitionName);
  let host = $state<HTMLDivElement>();
  let requests = $state<boolean[]>([]);
  let cellCalls = 0;
  let measuredCells = $state(0);
  const theme = sample.motion === undefined ? undefined : { token: { motion: sample.motion } };

  function getContainer(trigger: HTMLElement) {
    const scope = trigger.closest('[data-picker-motion-case]');
    return host ?? scope?.querySelector<HTMLDivElement>('.motion-popup-host')
      ?? trigger.ownerDocument.body;
  }

  /** Captures the footer's own ancestry on hydration, before other effects can move it. */
  function recordDraftHost(input: HTMLInputElement) {
    input.dataset.mountHost = input.closest('.motion-popup-host') ? 'portal' : 'inline';
  }

  function changeOpen(next: boolean) {
    requests.push(next);
    open = next;
  }

  /** Records each cell render without making the counter a dependency of the snippet. */
  function countCell(origin: Snippet) {
    cellCalls++;
    return origin;
  }

  const pickerProps = $derived({
    ...pickerMotionProps(sample, name),
    prefixCls: sample.prefixCls,
    open,
    placement: sample.placement,
    name: inForm ? 'selection' : undefined,
    onOpenChange: changeOpen,
    classNames: { popup: { root: 'motion-audit-popup' } },
    renderExtraFooter: sample.draft ? draft : undefined,
    cellRender: recordHooks && updated ? recordCell : undefined,
    getPopupContainer: sample.portal ? getContainer : undefined
  });
</script>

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

<svelte:head>{@html `<style>${treeSelectMotionCss}</style>`}</svelte:head>

{#snippet recordCell(_value: unknown, info: { originNode: Snippet })}
  {@const origin = countCell(info.originNode)}
  {@render origin()}
{/snippet}

{#snippet draft()}
  <input data-motion-draft aria-label="Picker footer draft" defaultValue="Initial draft"
    name={inForm ? 'footer' : undefined} required={inForm} {@attach recordDraftHost} />
{/snippet}

{#snippet picker()}
  <div class="motion-anchor">
    {#if mounted}
      {#if sample.family === 'date'}
        <DatePicker {...pickerProps} {...singleValue} />
      {:else if sample.family === 'range'}
        <RangePicker {...pickerProps} {...rangeValue} />
      {:else if sample.family === 'time'}
        <TimePicker {...pickerProps} {...singleValue} />
      {:else}
        <TimeRangePicker {...pickerProps} {...rangeValue} />
      {/if}
    {/if}
  </div>
{/snippet}

<ConfigProvider prefixCls={sample.rootPrefix} {theme}>
  <section id="picker-motion-fixture" data-picker-motion-case>
    <button type="button" data-picker-motion-open onclick={() => { open = true; }}>Open</button>
    <button type="button" data-picker-motion-close onclick={() => { open = false; }}>Close</button>
    <button type="button" data-picker-motion-rename
      onclick={() => { name = 'audit-replaced'; }}>Rename transition</button>
    {#if retained}
      <button type="button" data-picker-retention-update
        onclick={() => { updated = true; }}>Update picker value</button>
      <button type="button" data-picker-retention-remove
        onclick={() => { mounted = false; }}>Remove picker</button>
    {/if}
    {#if recordHooks}
      <button type="button" data-picker-retention-read-hooks
        onclick={() => { measuredCells = cellCalls; }}>Read cell calls</button>
      <output data-picker-retention-hooks>{measuredCells}</output>
    {/if}
    {#if inForm}
      <form data-picker-retention-form>{@render picker()}</form>
    {:else}
      {@render picker()}
    {/if}
    <div class="motion-popup-host" bind:this={host}></div>
    <output>{JSON.stringify(requests)}</output>
  </section>
</ConfigProvider>
