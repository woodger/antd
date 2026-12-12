<script lang="ts">
  import '../style/base.css';
  import '../vendor/space-addon.css';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getSpaceAddonPrefixCss } from './space-addon-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useCompact } from './space-compact-context';
  import { compactClasses } from './space-compact.engine';
  import type { SpaceAddonProps } from './space-compact.types';
  let {
    prefixCls,
    children,
    variant = 'outlined',
    disabled,
    status,
    class: className = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: SpaceAddonProps = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('space-addon', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-space-addon' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getSpaceAddonPrefixCss(componentPrefix, rootPrefix));
  const componentTheme = useComponentTheme('Addon');
  const compact = useCompact();
  let classes = $derived(compactClasses(componentPrefix, config.direction, compact));
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`space-addon-prefix:${componentPrefix}:${rootPrefix}`} />{/if}<div {...rest} bind:this={nativeElement} dir={config.direction}
  data-ant-space-addon-prefix={hasCustomPrefix ? componentPrefix : undefined}
  data-ant-space-addon-vars={hasCustomPrefix ? rootPrefix.replace(/\./g, '') : undefined}
  class={[
    `${componentPrefix} ant-space-addon-css-var`,
    componentTheme.className,
    classes,
    `${componentPrefix}-variant-${variant}`,
    compact?.size && `${componentPrefix}-${compact.size}`,
    disabled && `${componentPrefix}-disabled`,
    status && `${componentPrefix}-status-${status}`,
    className
  ]} style={inlineStyleText(componentTheme.style, style) || undefined}>
  {#if typeof children === 'function'}{@render children()}
  {:else if children !== undefined}<RenderContent value={children} />{/if}
</div>
