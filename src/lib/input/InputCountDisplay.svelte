<script lang="ts">
  import type { InputCountContent, InputCountInfo } from './input-count.types';

  let { value, info }: { value: InputCountContent; info: InputCountInfo; } = $props();
</script>

{#snippet content(node: InputCountContent)}
  {#if Array.isArray(node)}
    {#each node as child}{@render content(child)}{/each}
  {:else if typeof node === 'function'}{@render node(info)}
  {:else if typeof node !== 'boolean'}{node}{/if}
{/snippet}

{@render content(value)}
