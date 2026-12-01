<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    provideTableColumnScope,
    type TableColumnDeclaration
  } from './table-column-declarations.svelte';
  let { children, add, observe }: {
    children: Snippet;
    add: (entry: TableColumnDeclaration) => () => void;
    observe: (element: HTMLDivElement) => () => void;
  } = $props();

  provideTableColumnScope({ add: entry => add(entry) });
</script>

<div hidden data-ant-table-column-declarations {@attach observe}>
  {@render children()}
</div>
