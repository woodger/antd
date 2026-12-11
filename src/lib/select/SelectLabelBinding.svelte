<script module lang="ts">
  import type { Snippet } from 'svelte';

  export interface SelectLabelBindingProps<Data> {
    renderer: Snippet<[Data]>;
    data: Data;
    capture: (label: Snippet) => void;
  }
</script>

<script lang="ts" generics="Data">
  // Bind a label to its source data so an overflow renderer can render it later.
  import { untrack } from 'svelte';

  let { renderer, data, capture }: SelectLabelBindingProps<Data> = $props();

  const template = untrack(() => renderer);
  const snapshot = untrack(() => data);
  untrack(() => capture(label));
</script>

{#snippet label()}{@render template(snapshot)}{/snippet}
