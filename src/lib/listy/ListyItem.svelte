<script lang="ts" generics="T">
  // Renders content only for rows mounted by the raw list or the virtual window.
  import type { Attachment } from 'svelte/attachments';
  import RenderContent from '../RenderContent.svelte';
  import type { ListyItem } from './listy.engine';
  import type { ListyProps } from './listy.types';

  let { row, itemRender, prefixCls, class: className, style, scrollKey, attach }: {
    row: ListyItem<T>;
    itemRender: ListyProps<T>['itemRender'];
    prefixCls: string;
    class?: string;
    style?: string;
    scrollKey?: string;
    attach?: Attachment<HTMLDivElement>;
  } = $props();

  const content = $derived(typeof itemRender === 'function'
    ? undefined : itemRender.render(row.item, row.index));
</script>

<div {@attach attach} data-ant-listy-item class={[`${prefixCls}-item`, className]}
  {style} data-key={scrollKey}>
  {#if typeof itemRender === 'function'}
    {@render itemRender(row.item, row.index)}
  {:else}
    <RenderContent value={content} />
  {/if}
</div>
