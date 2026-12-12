<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Popconfirm, Popover, Slider, Tooltip, TypographyText, TooltipUniqueProvider, type TooltipProps
  } from '@woodger/antd';
  import {
    createPopupMotionHooks, isSharedMotion, startsPopupMotionOpen,
    type MotionEntry, type PopupMotionProfile
  } from '../popup/popup-motion-driver';

  let { profile, onEmit }: {
    profile: PopupMotionProfile;
    onEmit?: (entry: MotionEntry) => void;
  } = $props();
  let open = $state(untrack(() => startsPopupMotionOpen(profile)));
  let entries = $state.raw<MotionEntry[]>([]);
  let mounted = $state(true);

  /** Mirrors the callback trace from the official React fixture. */
  function emit(entry: MotionEntry) {
    entries = [...entries, entry];
    onEmit?.(entry);
  }

  const hooks = $derived(createPopupMotionHooks(profile, emit));
  const surface = $derived({
    open: isSharedMotion(profile) ? undefined : open,
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    title: 'Motion payload',
    rootClassName: 'motion-surface-probe',
    popupStyle: { width: 141, paddingLeft: 7, zIndex: 660 },
    classNames: { container: 'motion-container' },
    styles: { container: { paddingLeft: 11 } },
    motion: { motionName: 'fallback-motion' },
    popupMotion: profile === 'clear' ? undefined : hooks,
    forceRender: profile === 'force-render' || profile === 'override-force-render'
      || profile === 'immediate-leave',
    destroyOnHidden: profile === 'destroy-on-hidden',
    afterOpenChange: value => emit({ part: 'owner', step: 'settled', open: value }),
    onOpenChange: next => { open = next; }
  } satisfies Omit<TooltipProps, 'children'>);
</script>

<svelte:head>
  <style>.motion-probe-hidden { display: none; }</style>
</svelte:head>

{#snippet trigger()}
  <button id="motion-trigger" type="button">Motion trigger</button>
{/snippet}

<main style:padding="100px">
  {#if mounted}
    {#if profile === 'popover' || profile === 'end-veto'}
      <Popover {...surface} content="Details" children={trigger} />
    {:else if profile === 'popconfirm'}
      <Popconfirm {...surface} children={trigger} />
    {:else if profile === 'slider'}
      <Slider defaultValue={42} tooltip={surface} style={{ width: '300px', margin: '55px 64px' }} />
    {:else if profile === 'typography'}
      <TypographyText id="motion-trigger" style={{ width: '100px' }} ellipsis={{ tooltip: surface }}>
        Text that overflows the available width
      </TypographyText>
    {:else if isSharedMotion(profile)}
      <TooltipUniqueProvider>
        <Tooltip {...surface} children={trigger} />
      </TooltipUniqueProvider>
    {:else}
      <Tooltip {...surface} children={trigger} />
    {/if}
  {/if}
  <button id="motion-switch" onclick={() => { open = !open; }}>Switch</button>
  <button id="motion-remove" onclick={() => { mounted = false; }}>Remove</button>
  <output id="motion-events" hidden>{JSON.stringify(entries)}</output>
</main>
