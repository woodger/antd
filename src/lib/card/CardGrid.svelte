<script lang="ts">
  import '../style/base.css';
  import './card.css';
  import type { CardGridProps } from './card.types';
  import { useConfig } from '../config-provider/config-context';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useCard } from './card-context';
  import RenderContent from '../RenderContent.svelte';
  let {
    children,
    hoverable = true,
    class: className = '',
    style,
    prefixCls: customizePrefixCls,
    nativeElement = $bindable(),
    ...rest
  }: CardGridProps = $props();
  const config = useConfig();
  const card = useCard();
  let prefixCls = $derived(customizePrefixCls === undefined && card
    ? card.prefixCls : config.getPrefixCls('card', customizePrefixCls));
</script>

<div {...rest} bind:this={nativeElement} data-ant-card-grid
  class={[`${prefixCls}-grid`, hoverable && `${prefixCls}-grid-hoverable`, className]}
  style={style == null ? undefined : inlineStyleText(style)}>{#if typeof children === 'function'}{@render children()}
  {:else if children !== undefined}<RenderContent value={children} />{/if}</div>
