<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { SelectPopupContent } from './select.types';
  import SelectPopupContentBody from './SelectPopupContentBody.svelte';

  let { value, origin, active, isolate, cacheWhenClosed = true }: {
    value: SelectPopupContent;
    origin: Snippet;
    active: boolean;
    isolate: boolean;
    cacheWhenClosed?: boolean;
  } = $props();
  // rc-trigger retains the accepted renderer output while closed. The legacy Snippet slots
  // in Cascader and TreeSelect continue to accept live updates outside a producer transition.
  let incoming = $derived({ value, isolate, cacheWhenClosed });
  let accepted = $state.raw(untrack(() => incoming));
  let rendered = $derived(
    active || !cacheWhenClosed && !accepted.cacheWhenClosed ? incoming : accepted
  );
  $effect(() => {
    if (active || !cacheWhenClosed && !untrack(() => accepted.cacheWhenClosed)) {
      accepted = incoming;
    }
  });
</script>

{#key rendered.isolate}<SelectPopupContentBody value={rendered.value} {origin} isolate={rendered.isolate} />{/key}
