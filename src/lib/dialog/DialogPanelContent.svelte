<script lang="ts">
  // Выводит результат рендера. Исходную панель и её DOM-связи предоставляет владелец.
  import type { Snippet } from 'svelte';
  import type { DialogPanelNodeProps, DialogPanelRenderResult } from './dialog-panel.types';

  let { value, copy }: {
    value: DialogPanelRenderResult;
    copy: Snippet<[DialogPanelNodeProps]>;
  } = $props();
</script>

{#snippet content(node: DialogPanelRenderResult)}
  {#if Array.isArray(node)}
    {#each node as child}{@render content(child)}{/each}
  {:else if node && typeof node === 'object' && 'panel' in node}
    {@render copy(node.panel)}
  {:else if typeof node === 'function'}{@render node()}
  {:else if typeof node !== 'boolean'}{node}{/if}
{/snippet}

{@render content(value)}
