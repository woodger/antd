<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Tabs, type TabsMoreProps } from '@woodger/antd';
  import type {
    TabsMoreTriggerEvent, TabsMoreTriggerEventProfile, TabsMoreTriggerRecord
  } from '../tabs/tabs-more-trigger-events-driver';

  let { profile }: { profile: TabsMoreTriggerEventProfile; } = $props();
  let visible = $state(false);
  let mounted = $state(true);
  let listener = $state<'first' | 'next'>('first');
  let events = $state.raw<TabsMoreTriggerRecord[]>([]);
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: 'Tab title ' + index
  }));

  /** Records when the native event reached More while its currentTarget is available. */
  function observe(kind: TabsMoreTriggerEvent, current: typeof listener) {
    return (event: (MouseEvent | FocusEvent | TouchEvent) & { currentTarget: HTMLButtonElement }) => {
      const button = event.currentTarget;
      const target = event.target;
      const EventClass = kind === 'touch' ? TouchEvent
        : kind === 'blur' || kind === 'focus' ? FocusEvent : MouseEvent;
      events = [...events, {
        event: kind, listener: current,
        button: button instanceof HTMLButtonElement && button.matches('.ant-tabs-nav-more'),
        connected: button.isConnected,
        target: target === button ? 'button' : target instanceof Element ? target.id : '',
        prevented: event.defaultPrevented, native: event instanceof EventClass
      }];
    };
  }

  /** Makes the active DOM handler finish after a synchronous change to its owner. */
  function request(open: boolean) {
    events = [...events, { event: 'request', open }];
    if (profile === 'events') return;
    flushSync(() => {
      if (profile === 'replace') listener = 'next';
      else mounted = false;
    });
  }

  const more = $derived<TabsMoreProps>({
    visible,
    trigger: profile === 'events' ? ['click', 'focus', 'contextMenu'] : ['click'],
    hideAction: profile === 'events' ? ['click', 'focus', 'contextMenu'] : ['click'],
    transitionName: '',
    icon,
    popupRender: panel,
    onVisibleChange: request,
    onOverlayClick: () => { events = [...events, { event: 'overlay' }]; },
    onMouseEnter: observe('enter', listener),
    onMouseLeave: observe('leave', listener),
    onMouseDown: observe('down', listener),
    onClick: observe('click', listener),
    onContextMenu: observe('context', listener),
    onTouchStart: observe('touch', listener),
    onFocus: observe('focus', listener),
    onBlur: observe('blur', listener)
  });
</script>

{#snippet icon()}
  <span style:display="inline-flex" style:gap="6px">
    <span id="more-events-primary">More</span>
    <span id="more-events-secondary">options</span>
  </span>
{/snippet}

{#snippet panel()}
  <button id="more-events-panel" type="button">Popup action</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="more-events-open" type="button" onclick={() => { visible = true; }}>Open popup</button>
  <button id="more-events-outside" type="button">Outside</button>
  {#if mounted}
    <Tabs id="more-events-tabs" {items} {more} style="width:270px" />
  {/if}
  <output id="more-events-output" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
