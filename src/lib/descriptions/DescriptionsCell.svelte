<script lang="ts">
  import RenderContent from '../RenderContent.svelte';
  import { hasContentSlot } from '../render-content.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import type { DescriptionsCellSlots } from './descriptions.types';
  import type { ResolvedDescriptionsItem } from './descriptions.engine';
  let {
    prefixCls,
    item,
    component,
    kind,
    span,
    bordered,
    colon,
    classNames,
    styles
  }: {
    prefixCls: string;
    item: ResolvedDescriptionsItem;
    component: 'th' | 'td';
    kind: 'label' | 'content' | 'item';
    span: number;
    bordered: boolean;
    colon: boolean;
    classNames: DescriptionsCellSlots;
    styles: DescriptionsCellSlots<CSSStyle>;
  } = $props();
  let label = $derived(kind !== 'content' ? item.label : undefined);
  let content = $derived(kind !== 'label' ? item.children : undefined);
  let showLabel = $derived(hasContentSlot(label));
  let showContent = $derived(hasContentSlot(content));
  let merged = $derived({
    label: mergeInlineStyleLayers(styles.label, item.styles?.label),
    content: mergeInlineStyleLayers(styles.content, item.styles?.content)
  });
  let cellStyle = $derived(
    inlineStyleText(item.style, bordered && kind !== 'item' ? merged[kind] : undefined)
  );
</script>

<svelte:element this={component} colspan={span}
  class={[
      item.class,
      bordered
        ? [
          `${prefixCls}-item-${kind}`,
          classNames[kind as 'label' | 'content'],
          item.classNames?.[kind as 'label' | 'content']
        ]
        : `${prefixCls}-item`
    ]}
  style={cellStyle}>
  {#if bordered}
    {#if showLabel}<span><RenderContent value={label} /></span>{/if}{#if showContent}
      <span><RenderContent value={content} /></span>{/if}
  {:else}
    <div class={`${prefixCls}-item-container`}>{#if showLabel}
        <span class={[
            `${prefixCls}-item-label`,
            !colon && `${prefixCls}-item-no-colon`,
            classNames.label,
            item.classNames?.label
          ]} style={inlineStyleText(merged.label)}><RenderContent value={label} /></span>
      {/if}{#if showContent}
        <span class={[
            `${prefixCls}-item-content`,
            classNames.content,
            item.classNames?.content
          ]} style={inlineStyleText(merged.content)}><RenderContent value={content} /></span>
      {/if}
    </div>
  {/if}
</svelte:element>
