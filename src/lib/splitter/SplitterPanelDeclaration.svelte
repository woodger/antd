<script lang="ts">
  // Registers settings and content so the visible panel can render the snippet on demand.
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
