<script lang="ts">
  import {
    ConfigProvider, Popconfirm, Popover, Select, Tabs, Tooltip, TooltipUniqueProvider,
    type TabsMoreProps
  } from '@woodger/antd';
  import { flushSync } from 'svelte';
  import {
    readOwnedPopupClick, type OwnedPopupClickEvent, type OwnedPopupClickProfile
  } from '../popup/owned-popup-click-driver';

  let { profile }: { profile: OwnedPopupClickProfile } = $props();
  let mounted = $state(true);
  let revision = $state(0);
  let events = $state<OwnedPopupClickEvent[]>([]);
  const options = [{ value: 'alpha', label: 'Alpha' }];
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflowing tab ' + index, children: 'Content ' + index
  }));
  const actions = $derived(profile === 'tabs-chain'
    ? ['portaled', 'prevent', 'stop', 'replace', 'stop-at-inner', 'remove']
    : ['portaled', 'prevent', 'stop', 'replace', 'remove']);

  /** Changes the owner while the native event is on its way to the popup. */
  function handleContent(action: string, event: MouseEvent) {
    events.push(['content', action]);
    if (action === 'prevent') event.preventDefault();
    if (action === 'stop') event.stopPropagation();
    if (action === 'replace' || action === 'replace-direct') {
      flushSync(() => { revision++; });
    }
    if (action === 'remove') flushSync(() => { mounted = false; });
  }

  /** Keeps the nested list outside the owner's DOM tree. */
  function getPortal(trigger: HTMLElement) {
    return trigger.ownerDocument.body;
  }

  /** Observes native currentTarget and retains the owner revision from before the click. */
  function record(event: MouseEvent, listener: string) {
    events.push(readOwnedPopupClick(listener, event, event.currentTarget));
  }

  const onPopupClick = $derived.by(() => {
    const listener = 'owner-' + revision;

    /** The delegated callback uses the same receiver as the native surface. */
    return function(this: EventTarget, event: MouseEvent) {
      if (this !== event.currentTarget) events.push(['receiver', listener]);
      record(event, listener);
    };
  });

  /** The extra Popover in the chain receives its own callback before Tabs. */
  function handleInnerClick(this: EventTarget, event: MouseEvent) {
    if (this !== event.currentTarget) events.push(['receiver', 'inner']);
    record(event, 'inner');
    if (event.target instanceof Element && event.target.textContent === 'stop-at-inner') {
      event.stopPropagation();
    }
  }

  const more: TabsMoreProps = $derived.by(() => {
    const listener = 'owner-' + revision;
    const icon = 'More ' + revision;
    return {
      icon,
      visible: true,
      trigger: ['click'],
      overlayClassName: 'owned-click-owner',
      popupRender: profile === 'tabs-chain' ? chain : content,
      // Tabs keeps the receiver set to the effective More options for the captured listener.
      onOverlayClick(this: TabsMoreProps, event: MouseEvent) {
        if (this?.icon !== icon) events.push(['receiver', listener]);
        record(event, listener);
      }
    };
  });
</script>

{#snippet nestedContent(origin: import('svelte').Snippet)}
  {@render origin()}
  {#each actions as action (action)}
    <button type="button" onclick={event => handleContent(action, event)}>{action}</button>
  {/each}
{/snippet}

{#snippet content()}
  <div>
    <button type="button" onclick={event => handleContent('direct', event)}>direct</button>
    <button type="button" onclick={event => handleContent('replace-direct', event)}>
      replace-direct
    </button>
    <Select open virtual={false} {options} popupRender={() => nestedContent}
      getPopupContainer={getPortal} style="width:180px" aria-label="Owned choice" />
  </div>
{/snippet}

{#snippet chain()}
  <Popover open trigger={[]} rootClassName="owned-click-inner" {content}
    onPopupClick={handleInnerClick} getPopupContainer={getPortal}>
    <button type="button">Inner overlay</button>
  </Popover>
{/snippet}

{#snippet confirmation()}
  <Popconfirm open trigger={[]} title="Proceed" description={content}
    unique={profile === 'shared-popconfirm'} rootClassName="owned-click-owner" {onPopupClick}>
    <button type="button">Confirmation</button>
  </Popconfirm>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  {#if mounted}
    <div class="stage">
      {#if profile === 'tabs' || profile === 'tabs-chain'}
        <Tabs {items} {more} style="width:260px" />
      {:else if profile === 'popover'}
        <Popover open trigger={[]} rootClassName="owned-click-owner" {content} {onPopupClick}>
          <button type="button">Popover</button>
        </Popover>
      {:else if profile === 'shared-popconfirm'}
        <TooltipUniqueProvider>
          {@render confirmation()}
        </TooltipUniqueProvider>
      {:else if profile === 'popconfirm'}
        {@render confirmation()}
      {:else}
        <Tooltip open trigger={[]} rootClassName="owned-click-owner" title={content} {onPopupClick}>
          <button type="button">Tooltip</button>
        </Tooltip>
      {/if}
    </div>
  {/if}
  <output id="owned-click-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>

<style>
  .stage {
    margin: 140px;
  }
</style>
