<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Slider, type SliderTooltipConfig } from '@woodger/antd';
  import type {
    SliderTriggerEntry, SliderTriggerEventName, SliderTriggerProfile
  } from '../slider/slider-trigger-events-driver';

  let { profile }: { profile: SliderTriggerProfile; } = $props();
  const range = $derived(['pinned-range', 'active-range', 'touch-range', 'unpin'].includes(profile));
  let pinned = $state(true);
  let mounted = $state(true);
  let replacement = $state(false);
  let events = $state.raw<SliderTriggerEntry[]>([]);

  /** Samples the actual input while dispatch still exposes the tooltip's chosen native handle. */
  function observe(name: SliderTriggerEventName, listener: string) {
    return (event: (MouseEvent | FocusEvent | TouchEvent) & { currentTarget: Element }) => {
      const input = event.currentTarget;
      const EventClass = name === 'touch' ? TouchEvent
        : name === 'focus' || name === 'blur' ? FocusEvent : MouseEvent;
      events = [...events, {
        event: name,
        listener,
        type: event.type,
        value: Number(input.getAttribute('aria-valuenow')),
        handle: input instanceof HTMLInputElement && input.type === 'range' && input === event.target,
        native: event instanceof EventClass,
        prevented: event.defaultPrevented,
        connected: input.isConnected
      }];
    };
  }

  /** Replaces the listener during a visibility request that the owner declines. */
  function request(open: boolean) {
    if (profile !== 'replace' && profile !== 'remove') return;

    events = [...events, { event: 'request', open }];
    flushSync(() => {
      if (profile === 'replace') replacement = true;
      else mounted = false;
    });
  }

  const tooltip = $derived.by<SliderTooltipConfig>(() => {
    const listener = replacement ? 'replacement' : 'initial';
    const open = range ? profile !== 'active-range' && pinned || undefined : false;
    return {
      open,
      trigger: ['click', 'focus', 'contextMenu'],
      formatter: profile === 'empty' ? null : undefined,
      onOpenChange: request,
      onMouseEnter: observe('enter', listener),
      onMouseLeave: observe('leave', listener),
      onMouseDown: observe('down', listener),
      onClick: observe('click', listener),
      onContextMenu: observe('context', listener),
      onTouchStart: observe('touch', listener),
      onFocus: observe('focus', listener),
      onBlur: observe('blur', listener)
    };
  });
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="slider-events-outside" type="button">Outside</button>
  <button id="slider-events-unpin" type="button" onclick={() => { pinned = false; }}>Unpin</button>
  {#if mounted}
    {#if range}
      <Slider range defaultValue={[30, 70]} {tooltip} style={{
        width: '360px',
        margin: '100px 120px'
      }} />
    {:else}
      <Slider defaultValue={35} {tooltip} disabled={profile === 'disabled'} style={{
        width: '360px',
        margin: '100px 120px'
      }} />
    {/if}
  {/if}
  <output id="slider-events-output" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
