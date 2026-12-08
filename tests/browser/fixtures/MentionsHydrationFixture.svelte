<script lang="ts">
  import { Mentions } from '@woodger/antd';
  import MentionsComputedPopupFixture from './MentionsComputedPopupFixture.svelte';

  let { profile }: { profile: string; } = $props();
  const initial = $derived(profile.includes('-empty-') ? ''
    : profile === 'default-multiline' ? '\n</textarea>&\nDraft @ali' : 'Draft @ali');
  const controlled = $derived(profile.startsWith('controlled-'));
  const count = $derived(profile.startsWith('count-') ? { show: true, max: 20 } : undefined);
  const reset = $derived(profile.endsWith('-native-reset') ? 'Reset draft' : undefined);
  let placeholder = $state<string>();
  let events = $state<string[]>([]);
  let focusEvents = $state<string[]>([]);

  /** Reads the DOM value at the public focus callback boundary. */
  function recordFocus(event: FocusEvent) {
    if (event.target instanceof HTMLTextAreaElement) focusEvents.push(event.target.value);
  }
</script>

{#if profile === 'computed-popup'}
  <MentionsComputedPopupFixture />
{:else}
  <form>
    <Mentions
      id={profile === 'default-generated' ? undefined : 'hydrating-mentions'}
      name="mention"
      aria-label="Hydration editor"
      value={controlled ? initial : undefined}
      defaultValue={initial}
      defaultvalue={reset}
      {count}
      {placeholder}
      onChange={text => events.push(text)}
      onFocus={recordFocus}
    />
  </form>
  <output id="hydration-events">{JSON.stringify(events)}</output>
  <output id="hydration-focus-events">{JSON.stringify(focusEvents)}</output>
  {#if profile.includes('-props-')}
    <button type="button" id="update-hydration-placeholder"
      onclick={() => placeholder = 'Updated placeholder'}>Update placeholder</button>
  {/if}
{/if}
