<script lang="ts">
  import { Cascader } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string; } = $props();
  const options = [{ value: 'a', label: 'Alpha', marker: 'a' }];
  let mounted = $state(true);
  let ownerRevision = $state(0);
  let events = $state<unknown[][]>([]);
  const multiple = $derived(profile === 'switch-from-multiple'
    ? ownerRevision === 0 : profile === 'switch-from-single' && ownerRevision > 0);
  const onOpenChange = $derived(trackOpening(ownerRevision));

  /** Keep option markers in the path shape published by the Cascader. */
  function recordOptions(data: unknown): unknown {
    if (Array.isArray(data)) return data.map(recordOptions);
    return data && typeof data === 'object' ? Reflect.get(data, 'marker') : null;
  }

  function onChange(value: unknown, options: unknown) {
    events.push(['change', value, recordOptions(options)]);
    flushSync(() => {
      ownerRevision++;
      if (profile.startsWith('unmount-')) mounted = false;
    });
  }

  /** Identify which version of the owner's callback receives the request. */
  function trackOpening(callbackRevision: number) {
    return function recordOpen(open: boolean) {
      events.push(['open', callbackRevision, open]);
    };
  }
</script>

{#if mounted}
  <Cascader id="cascader-owner" style="width:240px;" {options} {multiple}
    transitionName="" {onChange} {onOpenChange} />
{/if}
<output id="cascader-owner-events" hidden>{JSON.stringify(events)}</output>
