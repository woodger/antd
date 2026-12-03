<script lang="ts">
  // Registers settings and children so the visible panel can render the content on demand.
  import { onDestroy } from 'svelte';
  import { useSplitterPanelScope } from './splitter-panel-context';
  import type { SplitterPanelProps } from './splitter.types';

  let props: SplitterPanelProps = $props();
  let marker = $state<HTMLTemplateElement>();
  const panel = $derived({ ...props });
  const add = useSplitterPanelScope();

  if (add) {
    onDestroy(add({
      get panel() { return panel; },
      get marker() { return marker; }
    }));
  }
</script>

{#if add}<template bind:this={marker}></template>{/if}
