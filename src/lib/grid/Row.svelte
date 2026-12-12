<script lang="ts">
  import '../style/base.css';
  import '../vendor/grid.css';
  import { untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getGridRowPrefixCss } from './grid-row-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { createBreakpoint } from './grid-breakpoint.model.svelte.js';
  import { provideGridRow } from './grid-context';
  import {
    getGridMediaQueries, gridGutters, gridHalfGutter, gridInlineStyle, gridResponsiveValue
  } from './grid.engine';
  import type { RowProps } from './grid.types';

  let {
    prefixCls,
    children,
    gutter = 0,
    align,
    justify,
    wrap,
    class: className = '',
    style,
    dir,
    nativeElement = $bindable(),
    ...rest
  }: RowProps = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('row', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-row');
  let prefixCss = $derived(runtimeStyles && getGridRowPrefixCss(componentPrefix));
  const componentTheme = useComponentTheme('Grid');
  const designTokens = useDesignTokenContext();
  const breakpoint = createBreakpoint();
  let mediaQueries = $derived(designTokens.enabled
    ? getGridMediaQueries(designTokens.state.token) : undefined);
  // $derived is lazy. Upstream validates breakpoints during SSR before attaching the observer.
  untrack(() => mediaQueries);
  let screens = $derived(breakpoint.connected ? breakpoint.screens : null);
  let gutters = $derived(gridGutters(gutter, screens));
  let alignment = $derived(gridResponsiveValue(align, screens));
  let justification = $derived(gridResponsiveValue(justify, screens));
  let margin = $derived(gridHalfGutter(gutters[0], true));
  let rowGap = $derived(typeof gutters[1] === 'number' ? `${gutters[1]}px` : gutters[1]);
  const rowStyle = $derived.by(() => {
    const layout = margin === undefined ? { rowGap } : { marginInline: margin, rowGap };
    return gridInlineStyle(componentTheme.style, layout, style);
  });
  provideGridRow({
    get gutter() {
      return gutters;
    },
    get wrap() {
      return wrap;
    }
  });
  $effect(() => breakpoint.connect(window, mediaQueries));
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`grid-row-prefix:${componentPrefix}`} />{/if}<div {...rest} bind:this={nativeElement} dir={dir ?? config.direction}
  data-ant-grid-row-prefix={hasCustomPrefix ? componentPrefix : undefined}
  class={[
      `${componentPrefix} ant-grid-css-var`,
      componentTheme.className,
      wrap === false && `${componentPrefix}-no-wrap`,
      alignment && `${componentPrefix}-${alignment}`,
      justification && `${componentPrefix}-${justification}`,
      config.direction === 'rtl' && `${componentPrefix}-rtl`,
      className
    ]}
  style={rowStyle}>
  {@render children?.()}
</div>
