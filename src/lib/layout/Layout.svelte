<script lang="ts">
  import '../style/base.css';
  import './layout.css';
  import { onDestroy } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideLayout } from './layout-context';
  import { createLayoutState } from './layout.model.svelte.js';
  import { getLayoutPrefixCss } from './layout-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { LayoutProps } from './layout.types';

  let {
    children,
    prefixCls,
    suffixCls: _suffixCls,
    hasSider,
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: LayoutProps = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('layout', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-layout');
  let prefixCss = $derived(runtimeStyles && getLayoutPrefixCss(componentPrefix, 'layout'));
  const componentTheme = useComponentTheme('Layout');
  const model = createLayoutState();
  provideLayout(model);
  onDestroy(() => model.destroy());
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`layout-prefix:${componentPrefix}`} />{/if}<div {...rest} bind:this={nativeElement} dir={config.direction} data-ant-layout-root=""
  data-ant-layout-prefix={hasCustomPrefix ? 'layout' : undefined}
  data-ant-has-sider={hasSider === false ? 'false' : undefined}
  class={[
      componentPrefix, 'ant-layout-css-var',
      componentTheme.className,
      (hasSider ?? model.hasSider) && `${componentPrefix}-has-sider`,
      config.direction === 'rtl' && `${componentPrefix}-rtl`,
      config.layout?.class,
      className,
      rootClassName
    ]} style={inlineStyleText(componentTheme.style, config.layout?.style, style)}>
  {@render children?.()}
</div>
