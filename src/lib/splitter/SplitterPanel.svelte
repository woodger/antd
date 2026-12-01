<script lang="ts">
  import { splitterPanelHidden, type SplitterPanel } from './splitter.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { serializeCssProperties } from '../style/inline-style.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import type { SplitterSize } from './splitter.types';

  let {
    panel,
    prefixCls = 'ant-splitter',
    size,
    class: className,
    style,
    motion,
    destroyOnHidden
  }: {
    panel: SplitterPanel;
    prefixCls?: string;
    size?: SplitterSize;
    class?: string;
    style: CSSStyle;
    motion: boolean;
    destroyOnHidden: boolean;
  } = $props();

  let hidden = $derived(splitterPanelHidden(size));
  let basis = $derived(size === undefined ? 'auto' : typeof size === 'number' ? `${size}px` : size);
  let panelStyle = $derived.by(() => {
    const layout = { flexBasis: basis, flexGrow: size === undefined ? 1 : 0 };
    const layers = [style, panel.style];

    // Computed sizes replace the object keys in place, preserving any flex shorthand order.
    const layoutLayer = layers.some(layer => typeof layer === 'object' && layer !== null)
      ? layout : serializeCssProperties(layout);
    return inlineStyleText(...layers, layoutLayer);
  });
</script>

<div
  class={[
    `${prefixCls}-panel`,
    hidden && `${prefixCls}-panel-hidden`,
    motion && `${prefixCls}-panel-transition`,
    className,
    panel.class
  ]}
  style={panelStyle}
>
  {#if !(destroyOnHidden && hidden)}
    {#if typeof panel.children === 'function'}{@render panel.children()}{:else if typeof panel.children !== 'boolean'}{panel.children ?? ''}{/if}
  {/if}
</div>
