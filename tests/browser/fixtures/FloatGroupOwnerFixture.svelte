<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, FloatButton, FloatButtonGroup } from '@woodger/antd';
  import type { FloatGroupOwnerProfile } from '../float-button/float-group-owner-driver';

  let { profile }: { profile: FloatGroupOwnerProfile; } = $props();
  let mode = $state<'local' | 'closed' | 'opened'>(
    untrack(() => profile === 'release-initial-open' ? 'opened' : 'local')
  );
  let replaced = $state(false);
  let mounted = $state(true);
  let events = $state.raw<string[]>([]);
  const open = $derived(mode === 'local' ? undefined : mode === 'opened');

  /** Writes the event trace into the owner, which can outlive the group. */
  function record(event: string) {
    events = [...events, event];
  }

  /** Replaces the listener or removes the group during the visibility request. */
  function request(next: boolean) {
    record(`request:${next}`);
    if (profile === 'replace-handler' && !replaced) {
      flushSync(() => { replaced = true; });
    }
    else if (profile === 'remove-owner') {
      flushSync(() => { mounted = false; });
    }
  }

  /** Records which listener received the event and whether its trigger is still attached. */
  function recordTrigger(listener: 'new' | 'original', event: MouseEvent) {
    const target = event.currentTarget;
    const connected = target instanceof Element && target.isConnected;
    record(`trigger:${listener}:${connected}`);
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <select aria-label="Floating visibility owner" bind:value={mode}>
    <option value="local">Local</option>
    <option value="closed">Force closed</option>
    <option value="opened">Force open</option>
  </select>
  <button type="button">Outside floating control</button>
  <output id="float-owner-events" hidden>{JSON.stringify(events)}</output>
  {#if mounted}
    <FloatButtonGroup class="float-owner-audit" aria-label="Floating actions" {open}
      trigger={profile === 'release-hover' ? 'hover' : 'click'} icon="+" closeIcon="−"
      onOpenChange={request} onClick={replaced
        ? event => recordTrigger('new', event)
        : event => recordTrigger('original', event)}>
      <FloatButton aria-label="Floating child" icon="Go" onClick={() => record('item')} />
    </FloatButtonGroup>
  {/if}
</ConfigProvider>
