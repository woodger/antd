<script lang="ts">
  import { ConfigProvider, Dropdown, type DropdownOpenChangeInfo } from '@woodger/antd';
  import {
    getDropdownCompletionOptions, type DropdownCompletionEvent, type DropdownCompletionProfile
  } from '../dropdown/dropdown-open-completion-driver';

  let { profile }: { profile: DropdownCompletionProfile } = $props();
  const options = $derived(getDropdownCompletionOptions(profile));
  let open = $state<boolean>();
  const visible = $derived(open ?? options.initiallyOpen);
  let mounted = $state(true);
  let updated = $state(false);
  let events = $state<DropdownCompletionEvent[]>([]);

  /** Applies or declines a request according to the controlled owner's configuration. */
  function handleRequest(next: boolean, info: DropdownOpenChangeInfo) {
    events.push(['request', next, info.source]);
    if (options.acceptRequests) open = next;
  }

  /** Reads the popup inside the callback, before the owner can change its lifecycle again. */
  function recordCompletion(listener: string, next: boolean) {
    const panel = document.querySelector('.completion-popup');
    events.push(['after', listener, next, Boolean(panel?.isConnected),
      panel?.checkVisibility() ?? false]);
  }

  /** Distinguishes the initial listener from the one installed during motion. */
  function initialCompletion(next: boolean) {
    recordCompletion('initial', next);
  }

  /** The replacement listener should receive the pending completion. */
  function updatedCompletion(next: boolean) {
    recordCompletion('updated', next);
  }
</script>

<ConfigProvider theme={{ token: { motion: options.animated } }}>
  <button id="completion-open" type="button" onclick={() => { open = true; }}>Open by owner</button>
  <button id="completion-close" type="button" onclick={() => { open = false; }}>Close by owner</button>
  <button id="completion-replace" type="button" onclick={() => { updated = true; }}>Replace listener</button>
  <button id="completion-remove" type="button" onclick={() => { mounted = false; }}>Remove owner</button>
  {#if mounted}
    <div style="margin:100px">
      <Dropdown open={visible} trigger="click" rootClassName="completion-popup"
        forceRender={options.forceRender} destroyOnHidden={options.destroyOnHidden}
        transitionName={options.customMotion ? 'completion-motion' : undefined}
        onOpenChange={handleRequest} afterOpenChange={updated ? updatedCompletion : initialCompletion}>
        {#snippet popupRender()}
          <button id="completion-content" type="button">Content</button>
        {/snippet}
        <button id="completion-trigger" type="button">Dropdown</button>
      </Dropdown>
    </div>
  {/if}
  <output id="completion-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
