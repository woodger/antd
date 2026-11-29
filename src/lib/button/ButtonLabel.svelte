<script lang="ts">
  // The owner supplies its content semantics. Snippets keep a stable wrapper for those styles.
  import type { Attachment } from 'svelte/attachments';
  import type { ClassValue } from 'svelte/elements';
  import { buttonLabel, buttonText } from './button.engine';
  import type { ButtonContent } from './button.types';

  let { value, insert, class: className, style, snippetRef }: {
    value: readonly ButtonContent[];
    insert: boolean;
    class?: ClassValue;
    style?: string;
    snippetRef?: Attachment<HTMLSpanElement>;
  } = $props();
  const label = $derived(buttonLabel(value));
</script>

{#each label.parts as part}
  {#if typeof part === 'function'}<span class={className} {style}
    {@attach label.single ? snippetRef : undefined}>{@render part()}</span>
  {:else if typeof part === 'string'}<span class={className} {style}>{buttonText(part, insert && label.single)}</span>
  {:else}{part}{/if}
{/each}
