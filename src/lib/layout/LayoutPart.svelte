<script lang="ts">
  import '../style/base.css';
  import './layout.css';
  import { useConfig } from '../config-provider/config-context';
  import { useLayout } from './layout-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getLayoutPrefixCss, getLayoutSectionPrefixCss } from './layout-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { LayoutSectionProps } from './layout.types';
  let {
    tag,
    part,
    children,
    prefixCls,
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: LayoutSectionProps & {
    tag: 'header' | 'footer' | 'main';
    part: 'header' | 'footer' | 'content';
  } = $props();
  const config = useConfig();
  // Section styles inherit Layout variables. Standalone sections and the base layout class define
  // their own scope.
  const layout = useLayout();
  const section = $derived.by(() => {
    const { suffixCls, ...attributes } = rest;
    // A supplied undefined shadows the section's default suffix in the upstream facade.
    const suffix = Object.hasOwn(rest, 'suffixCls') ? suffixCls : part;
    return { suffix, attributes };
  });
  const componentPrefix = $derived(config.getPrefixCls(
    section.suffix ? `layout-${section.suffix}` : 'layout', prefixCls
  ));
  const role = $derived.by(() => {
    if (prefixCls) return part;

    const { suffix } = section;
    if (!suffix) return 'layout';
    if (suffix === 'header' || suffix === 'footer' || suffix === 'content') return suffix;
  });
  const runtimeStyles = useRuntimeStyles();
  const needsSectionScope = $derived(role === 'layout' ? componentPrefix !== 'ant-layout'
    : role !== undefined && (componentPrefix !== `ant-layout-${role}` || !layout));
  const prefixCss = $derived.by(() => {
    if (!runtimeStyles || !role) return undefined;
    if (role === 'layout') return getLayoutPrefixCss(componentPrefix, role);
    return getLayoutSectionPrefixCss(componentPrefix, role, !layout);
  });
  const componentTheme = useComponentTheme('Layout');
  const themeStyle = $derived(!layout || role === 'layout' ? componentTheme.style : undefined);
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss}
    scope={`layout${role === 'layout' ? '' : `-${role}`}-prefix:${componentPrefix}`} />{/if}<svelte:element
  this={tag} {...section.attributes} bind:this={nativeElement} dir={config.direction}
  data-ant-layout-part={role ?? ''}
  data-ant-layout-prefix={needsSectionScope ? role : undefined}
  data-ant-layout-standalone={!layout ? '' : undefined}
  class={[role && 'ant-layout-css-var', componentPrefix, componentTheme.className, className, rootClassName]}
  style={inlineStyleText(themeStyle, style)}>
  {@render children?.()}
</svelte:element>
