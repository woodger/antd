<script lang="ts">
  // Keeps authored icons decorative while retaining the label gap and SVG alignment of Tag.
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import type { ClassValue } from 'svelte/elements';
  import { useConfig } from '../config-provider/config-context';

  let { icon, class: className, style, attach }: {
    icon: Snippet;
    class?: ClassValue;
    style?: string;
    attach?: Attachment<HTMLSpanElement>;
  } = $props();
  const config = useConfig();
</script>

<style>
  .ant-tag-icon {
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
  }

  /* A bare SVG needs inline layout inside the decorative wrapper for vertical alignment. */
  .ant-tag-icon:has(> :global(svg)) {
    display: inline-block;
  }

  .ant-tag-icon > :global(svg) {
    display: inline-block;
    vertical-align: middle;
    margin-block-end: 0.2em;
  }

  .ant-tag-icon + :global(.ant-tag-content) {
    margin-inline-start: calc(8px - var(--ant-line-width));
  }
</style>

<span class={['ant-tag-icon', config.iconPrefixCls, className]} {style} {@attach attach}
  aria-hidden="true" inert>{@render icon()}</span>
