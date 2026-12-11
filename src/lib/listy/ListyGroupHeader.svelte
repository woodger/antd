<script lang="ts" generics="T, K extends ListyKey">
  import type { Attachment } from 'svelte/attachments';
  import RenderContent from '../RenderContent.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import type { ListyHeader } from './listy.engine';
  import type { ListyGroup, ListyKey } from './listy.types';

  let {
    row,
    title,
    prefixCls,
    sticky = false,
    fixed = false,
    top,
    class: className,
    style,
    attach
  }: {
    row: ListyHeader<T, K>;
    title: ListyGroup<T, K>['title'];
    prefixCls: string;
    sticky?: boolean;
    fixed?: boolean;
    top?: number;
    class?: string;
    style?: CSSStyle;
    attach?: Attachment<HTMLDivElement>;
  } = $props();
  let headerStyle = $derived(inlineStyleText(
    style,
    top === undefined ? undefined : `top:${top}px`
  ));
  const content = $derived(typeof title === 'function'
    ? undefined : title.render(row.groupKey, row.items));
</script>

<div {@attach attach} class={[
  `${prefixCls}-group-header`,
  sticky && `${prefixCls}-group-header-sticky`,
  fixed && `${prefixCls}-group-header-fixed`,
  className
]} style={headerStyle}>
  {#if typeof title === 'function'}
    {@render title(row.groupKey, row.items)}
  {:else}
    <RenderContent value={content} />
  {/if}
</div>
