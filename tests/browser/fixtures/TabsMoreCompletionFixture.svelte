<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Tabs, type TabsMoreProps } from '@woodger/antd';
  import {
    getTabsMoreCompletionOptions, type TabsMoreCompletionEvent, type TabsMoreCompletionProfile
  } from '../tabs/tabs-more-completion-driver';

  let { profile }: { profile: TabsMoreCompletionProfile; } = $props();
  const options = $derived(getTabsMoreCompletionOptions(profile));
  let open = $state(untrack(() => options.initiallyOpen));
  let initialTriggerOpen = $state(untrack(() => options.initialTriggerOpen));
  let replacement = $state(false);
  let released = $state(false);
  let mounted = $state(true);
  let events = $state.raw<TabsMoreCompletionEvent[]>([]);
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: 'Tab title ' + index
  }));

  /** Records the contents that the listener can read during notification. */
  function record(
    event: TabsMoreCompletionEvent['event'],
    next: boolean,
    listener: TabsMoreCompletionEvent['listener'] = replacement ? 'replacement' : 'initial'
  ) {
    const body = document.getElementById('tabs-more-completion-body');
    events = [...events, {
      event, listener, open: next,
      mounted: Boolean(body?.isConnected), painted: body?.checkVisibility() ?? false
    }];
  }

  /** Handles requests independently of completion, including rejecting controlled events. */
  function request(next: boolean) {
    record('request', next);
    if (options.accept && options.control === 'controlled' && !released) open = next;
  }

  /** Fixes the listener's identity until the fixture replaces it. */
  function after(listener: TabsMoreCompletionEvent['listener']) {
    return (next: boolean) => record('after', next, listener);
  }

  const firstListener = after('initial');
  const nextListener = after('replacement');
  const more = $derived.by<TabsMoreProps>(() => {
    const settings: TabsMoreProps = {
      icon: 'More options',
      trigger: options.focus ? ['focus'] : ['click'],
      hideAction: options.openOnly ? [] : undefined,
      focusDelay: options.focusDelay,
      blurDelay: options.blurDelay,
      forceRender: options.force,
      autoDestroy: options.destroy,
      transitionName: options.animated ? 'tabs-more-completion' : '',
      defaultPopupVisible: initialTriggerOpen,
      afterOpenChange: replacement ? nextListener : firstListener,
      popupRender: body
    };
    if (options.control !== 'internal') {
      settings.visible = options.control === 'trigger' || released ? undefined : open;
      settings.onVisibleChange = request;
    }
    return settings;
  });
</script>

{#snippet body()}
  <button id="tabs-more-completion-body" type="button">Popup</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: options.animated } }}>
  <div>
    <button id="tabs-more-completion-open" type="button" onclick={() => { open = true; }}>Open</button>
    <button id="tabs-more-completion-close" type="button"
      onclick={() => { open = false; }}>Close</button>
    <button id="tabs-more-completion-replace" type="button"
      onclick={() => { replacement = true; }}>Replace listener</button>
    <button id="tabs-more-completion-release" type="button"
      onclick={() => { released = true; }}>Release</button>
    <button id="tabs-more-completion-default-off" type="button"
      onclick={() => { initialTriggerOpen = false; }}>Change default</button>
    <button id="tabs-more-completion-unmount" type="button"
      onclick={() => { mounted = false; }}>Remove</button>
    <input id="tabs-more-completion-outside" aria-label="Outside" />
  </div>
  {#if mounted}
    <Tabs id="tabs-more-completion-tabs" {items} {more} style="
      width:270px;
      margin:120px 100px
    "
      classNames={{ popup: { root: 'tabs-more-completion-popup' } }} />
  {/if}
  <output id="tabs-more-completion-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
