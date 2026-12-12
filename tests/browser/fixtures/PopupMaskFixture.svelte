<script lang="ts">
  import {
    ConfigProvider, Dropdown, Popconfirm, Popover, Tabs, Tooltip, TooltipUniqueProvider,
    type TabsMoreProps, type TooltipProps
  } from '@woodger/antd';
  import {
    getMaskCase, type PopupMaskEvent, type PopupMaskProfile
  } from '../popup/popup-mask-driver';
  import { untrack } from 'svelte';

  let { profile, initialOpen = false }: { profile: PopupMaskProfile; initialOpen?: boolean } = $props();
  const sample = $derived(getMaskCase(profile));
  let open = $state(untrack(() => initialOpen));
  let mask = $state(true);
  let maskClosable = $state<boolean | undefined>(false);
  let events = $state<PopupMaskEvent[]>([]);
  let target = $state<HTMLDivElement>();
  let alternateTarget = $state<HTMLDivElement>();
  let moved = $state(false);
  let attached = $state(true);
  const zIndex = 2710;
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflow tab ' + index
  }));

  /** Logs public requests and accepts them in the controlled owner. */
  function notify(next: boolean) {
    events.push(['request', next]);
    open = next;
  }

  /** Resolves the same physical outlet for the panel and mask. */
  function getContainer(trigger: HTMLElement) {
    const outlet = moved ? alternateTarget : target;
    return outlet ?? trigger.ownerDocument.body;
  }

  const motion: TooltipProps['maskMotion'] = {
    motionName: 'probe-mask-motion',
    motionAppear: false,
    onAppearStart() {
      events.push(['appear']);
      return { color: 'red' };
    },
    onEnterStart() { events.push(['enter']); },
    onLeaveStart() { events.push(['leave']); },
    onVisibleChanged(next) { events.push(['mask-complete', next]); }
  };
  const forceRender = $derived(!sample.animated && !sample.shared && !sample.destroy);
  const options = $derived({
    mask, maskClosable,
    maskMotion: sample.animated ? motion : undefined,
    open, forceRender, zIndex, destroyOnHidden: sample.destroy,
    rootClassName: 'probe-mask-popup',
    trigger: ['click'] as const,
    getPopupContainer: sample.shared ? undefined : getContainer,
    onOpenChange: notify
  });
  const more = $derived<TabsMoreProps>({
    mask, maskClosable, maskMotion: options.maskMotion,
    visible: open, forceRender, zIndex, trigger: ['click'],
    getPopupContainer: getContainer, popupRender: content,
    transitionName: '', onVisibleChange: notify
  });
</script>

{#snippet content()}
  <button type="button" onclick={() => { events.push(['inside']); }}>Inside mask probe</button>
{/snippet}

{#snippet owner()}
  {#if sample.family === 'dropdown'}
    <Dropdown {...options} popupRender={content} transitionName="" styles={{ root: { zIndex } }}>
      <button type="button">Dropdown</button>
    </Dropdown>
  {:else if sample.family === 'tabs'}
    <Tabs {items} {more} style="width:185px" classNames={{ popup: { root: 'probe-mask-popup' } }} />
  {:else if sample.family === 'popover'}
    <Popover {...options} {content}><button type="button">Popover</button></Popover>
  {:else if sample.family === 'popconfirm'}
    <Popconfirm {...options} unique={sample.shared} title={content}>
      <button type="button">Popconfirm</button>
    </Popconfirm>
  {:else}
    <Tooltip {...options} unique={sample.shared} title={content}>
      <button type="button">Tooltip</button>
    </Tooltip>
  {/if}
{/snippet}

<ConfigProvider theme={{ token: { motion: sample.animated } }}>
  <button id="probe-mask-open" type="button" onclick={() => { open = true; }}>Open</button>
  <button id="probe-mask-close" type="button" onclick={() => { open = false; }}>Close</button>
  <button id="probe-mask-lock" type="button" onclick={() => { maskClosable = false; }}>Lock</button>
  <button id="probe-mask-unlock" type="button" onclick={() => { maskClosable = undefined; }}>Unlock</button>
  <button id="probe-mask-disable" type="button" onclick={() => { mask = false; }}>Disable mask</button>
  <button id="probe-mask-move" type="button" onclick={() => { moved = true; }}>Move portal</button>
  <button id="probe-mask-remove" type="button" onclick={() => { attached = false; }}>Remove owner</button>
  <div class="probe-stage">
    {#if attached}
      {#if sample.shared}
        <TooltipUniqueProvider>{@render owner()}</TooltipUniqueProvider>
      {:else}
        {@render owner()}
      {/if}
    {/if}
  </div>
  <div id="probe-mask-portal" bind:this={target}></div>
  <div id="probe-mask-alternate" bind:this={alternateTarget}></div>
  <output id="probe-mask-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>

<style>
  .probe-stage {
    margin: 160px;
  }
</style>
