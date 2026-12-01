<script lang="ts">
  import { Mentions, type MentionsOption } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string; } = $props();
  let ownerRevision = $state(0);
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  const options = $derived([{ value: 'alice', label: 'Alice', title: ownerRevision ? 'new' : 'old' }]);
  const onSelect = $derived(trackSelection(ownerRevision));

  function onChange(value: string) {
    if (value !== '@alice ') {
      return;
    }
    events.push(['change', value]);
    flushSync(() => {
      ownerRevision++;
      if (profile.startsWith('unmount-')) mounted = false;
    });
  }

  /** Identify which callback receives the option and the prefix that was used for the choice. */
  function trackSelection(callbackRevision: number) {
    return function recordSelection(option: MentionsOption, prefix: string) {
      const title = 'title' in option ? option.title : undefined;
      events.push(['select', callbackRevision, option.value, title, prefix]);
    };
  }
</script>

{#if mounted}
  <Mentions id="mentions-owner" style="width:240px;" {options}
    prefix={ownerRevision ? '#' : '@'} transitionName="" {onChange} {onSelect} />
{/if}
<output id="mentions-owner-events" hidden>{JSON.stringify(events)}</output>
