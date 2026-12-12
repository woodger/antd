<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Popconfirm, Popover, Tooltip, TypographyText, TooltipUniqueProvider,
    type PopoverRef, type TooltipRef, type TooltipTrigger
  } from '@woodger/antd';
  import reference from './ant-design-overlay-point-reference.json';

  let { initialCase = 'tooltip-element', initialOpen = false }: {
    initialCase?: string;
    initialOpen?: boolean;
  } = $props();
  let selected = $state(untrack(() => initialCase));
  let events = $state<boolean[]>([]);
  let tooltip = $state<TooltipRef>();
  let popover = $state<PopoverRef>();
  const popup = $derived(tooltip ?? popover);
  let target = $state<'first' | 'second'>();
  let firstPortal = $state<HTMLDivElement>();
  let secondPortal = $state<HTMLDivElement>();
  const sample = $derived(reference.observations.find(({ id }) => id === selected)
    ?? reference.observations[0]);
  const triggers: readonly TooltipTrigger[] = ['click', 'contextMenu', 'focus', 'hover'];
  const trigger = $derived(triggers.find(value => value === sample.trigger) ?? 'contextMenu');
  const options = $derived({
    alignPoint: sample.point, trigger, placement: 'bottomLeft' as const,
    arrow: false, autoAdjustOverflow: false, id: 'reference-panel',
    defaultOpen: initialOpen, mouseEnterDelay: 0, mouseLeaveDelay: 0, unique: sample.shared,
    classNames: { root: 'reference-point-panel' },
    styles: { root: 'width:180px' },
    hideAction: sample.hideAction,
    getPopupContainer: target ? getContainer : undefined,
    onOpenChange(next: boolean) { events.push(next); }
  });

  function choose(event: Event & { currentTarget: HTMLSelectElement }) {
    selected = event.currentTarget.value;
    events = [];
  }

  function getContainer(anchor: HTMLElement) {
    const portal = target === 'second' ? secondPortal : firstPortal;
    return portal ?? anchor.ownerDocument.body;
  }
</script>

<style>
  .scroller {
    position: absolute;
    left: 100px;
    top: 130px;
    width: 520px;
    height: 300px;
    overflow: auto;
  }
  .inner {
    height: 600px;
    padding: 40px;
  }
  .anchor,
  .text-anchor :global(#reference-trigger) {
    width: 245px;
    height: 76px;
  }
  .text-anchor :global(#reference-trigger) {
    display: block;
  }
  .portal {
    width: 100px;
    height: 50px;
    overflow: auto;
  }
  .portal-space {
    height: 100px;
  }
</style>

{#snippet anchor()}
  <button type="button" id="reference-trigger" class="anchor">Trigger</button>
{/snippet}

{#snippet surface()}
  <div id="reference-scroller" class="scroller">
    <div class="inner">
      {#if sample.family === 'tooltip'}
        <Tooltip {...options} bind:ref={tooltip} title="Overlay title">
          {@render anchor()}
        </Tooltip>
      {:else if sample.family === 'popover'}
        {#snippet content()}<input aria-label="Popup draft" value="Draft" />{/snippet}
        <Popover {...options} bind:ref={popover} title="Overlay title" {content}>
          {@render anchor()}
        </Popover>
      {:else if sample.family === 'typography'}
        <div class="text-anchor">
          <TypographyText id="reference-trigger"
            ellipsis={{ tooltip: { ...options, title: 'Overlay title' } }}>
            Long text for a clipped title that needs a pointer-aligned hint and additional words
          </TypographyText>
        </div>
      {:else}
        <Popconfirm {...options} bind:ref={popover} title="Overlay title">
          {@render anchor()}
        </Popconfirm>
      {/if}
    </div>
  </div>
{/snippet}

<section id="overlay-point-fixture">
  <label>Point scenario
    <select value={selected} onchange={choose}>
      {#each reference.observations as { id } (id)}
        <option value={id}>{id}</option>
      {/each}
    </select>
  </label>
  <button type="button" onclick={() => popup?.forceAlign()}>Force point alignment</button>
  <button type="button" onclick={() => { target = 'first'; }}>Set point portal</button>
  <button type="button" onclick={() => { target = 'second'; }}>Move point portal</button>
  <div id="first-point-portal" class="portal" bind:this={firstPortal}>
    <div class="portal-space"></div>
  </div>
  <div id="second-point-portal" class="portal" bind:this={secondPortal}>
    <div class="portal-space"></div>
  </div>
  <output data-testid="point-events" hidden>{JSON.stringify(events)}</output>
  {#key selected}
    <ConfigProvider theme={{ token: { motion: false } }}>
      {#if sample.shared}<TooltipUniqueProvider>{@render surface()}</TooltipUniqueProvider>
      {:else}{@render surface()}{/if}
    </ConfigProvider>
  {/key}
</section>
