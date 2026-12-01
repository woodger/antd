<script lang="ts">
  import type { Snippet } from 'svelte';
  import { provideSplitterPanelScope, type RegisterSplitterPanel } from './splitter-panel-context';

  let { children, add, observe }: {
    children: Snippet;
    add: RegisterSplitterPanel;
    observe: (element: HTMLDivElement) => () => void;
  } = $props();

  provideSplitterPanelScope(entry => add(entry));
</script>

<div hidden data-ant-splitter-panel-declarations {@attach observe}>
  {@render children()}
</div>
