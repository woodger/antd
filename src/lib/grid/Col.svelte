<script lang="ts">
  import '../style/base.css';
  import '../vendor/grid.css';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { getGridColPrefixCss, getGridColPrefixScope } from './grid-col-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useGridRow } from './grid-context';
  import { gridColClasses, gridHalfGutter, gridInlineStyle, parseGridFlex } from './grid.engine';
  import type { ColProps } from './grid.types';

  let {
    children,
    span,
    order,
    offset,
    push,
    pull,
    flex,
    xs,
    sm,
    md,
    lg,
    xl,
    xxl,
    xxxl,
    prefixCls: customizePrefixCls,
    class: className = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: ColProps = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('Grid');
  const designTokens = useDesignTokenContext();
  let componentPrefix = $derived(config.getPrefixCls('col', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  let prefixScope = $derived(getGridColPrefixScope(
    componentPrefix, rootPrefix, designTokens.state.token
  ));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getGridColPrefixCss(
    componentPrefix, rootPrefix, designTokens.state.token
  ));
  let styleScope = $derived(prefixScope ?? config.gridMediaScope);
  const row = useGridRow();
  let responsive = $derived(
    gridColClasses(
      { span, order, offset, push, pull, xs, sm, md, lg, xl, xxl, xxxl },
      componentPrefix, rootPrefix
    )
  );
  const colStyle = $derived.by(() => {
    const layout: { paddingInline?: string; flex?: string; minWidth?: number; } = {};
    const padding = gridHalfGutter(row?.gutter[0]);
    if (padding !== undefined) layout.paddingInline = padding;

    if (flex || flex === 0) {
      layout.flex = parseGridFlex(flex);
      if (row?.wrap === false) layout.minWidth = 0;
    }

    return gridInlineStyle(componentTheme.style, layout, style, responsive.variables);
  });
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`grid-col-prefix:${prefixScope}`} />{/if}<div {...rest} {...responsive.attributes} bind:this={nativeElement} dir={config.direction} class={[
    `${componentPrefix} ant-grid-css-var`,
    componentTheme.className,
    styleScope && ['ant-grid-custom-media', styleScope],
    responsive.classes,
    config.direction === 'rtl' && `${componentPrefix}-rtl`,
    className
  ]}
  style={colStyle}>
  {@render children?.()}
</div>
