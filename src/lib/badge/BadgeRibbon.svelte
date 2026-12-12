<script lang="ts">
  import '../style/base.css';
  import '../vendor/badge-ribbon.css';
  // Places the ribbon over its content. The center, indicator, and corner slots receive their own
  // style layers.
  import { untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { presetColors } from '../theme/theme-token.types';
  import { connectBadgeRibbonStyle } from './badge-ribbon.dom';
  import { badgeStyleText, type BadgeStyleInput } from './badge-style.engine';
  import { getBadgeRibbonPrefixCss } from './badge-ribbon-prefix.engine';
  import RenderContent from '../RenderContent.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { BadgeRibbonProps, BadgeRibbonSemantic } from './badge-ribbon.types';

  let { nativeElement = $bindable(), ...props }: BadgeRibbonProps = $props();
  let {
    text,
    children,
    color,
    placement = 'end',
    class: className,
    style,
    rootClassName,
    prefixCls,
    classNames,
    styles
  } = $derived(props);

  const config = useConfig();
  const componentTheme = useComponentTheme('Badge');
  const token = useToken();
  // The indicator inherits Badge aliases from the wrapper without resetting the CSS variable scope again.
  let indicatorHash = $derived(componentTheme.className ? token.hashId : undefined);
  let prefix = $derived(config.getPrefixCls('ribbon', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getBadgeRibbonPrefixCss(config.getPrefixCls()));
  let isPreset = $derived(presetColors.some(preset => preset === color));
  let info = $derived({ props: { ...props, placement } });
  const resolve = <Value>(value: BadgeRibbonSemantic<Value> | undefined) =>
    (typeof value === 'function' ? value(info) : value) ?? {};
  let contextClasses = $derived(resolve(config.ribbon?.classNames));
  let localClasses = $derived(resolve(classNames));
  let contextStyles = $derived(resolve(config.ribbon?.styles));
  let localStyles = $derived(resolve(styles));
  let rootLayers = $derived([
    componentTheme.style,
    contextStyles.root,
    localStyles.root
  ]);
  let indicatorLayers = $derived<BadgeStyleInput[]>([
    color && !isPreset ? [['background', color]] : undefined,
    contextStyles.indicator,
    config.ribbon?.style,
    localStyles.indicator,
    style
  ]);
  let contentLayers = $derived([
    contextStyles.content,
    localStyles.content
  ]);
  let rootStyle = $derived(badgeStyleText(rootLayers));
  let indicatorStyle = $derived(badgeStyleText(indicatorLayers));
  let contentStyle = $derived(badgeStyleText(contentLayers));

  function rootStyles(node: HTMLDivElement) {
    const update = connectBadgeRibbonStyle(node);
    $effect(() => update(rootLayers));
  }

  function indicatorStyles(node: HTMLDivElement) {
    const update = connectBadgeRibbonStyle(node);
    $effect(() => update(indicatorLayers));
  }

  function contentStyles(node: HTMLSpanElement) {
    const update = connectBadgeRibbonStyle(node);
    $effect(() => update(contentLayers));
  }

  function cornerStyles(node: HTMLDivElement) {
    const update = connectBadgeRibbonStyle(node);
    $effect(() => update(color && !isPreset ? [[['color', color]]] : []));
  }
</script>

<style>
  /* Upstream registers the shared reset even with a local prefixCls. */
  .ant-ribbon-wrapper-css-var {
    font-family: var(--ant-font-family);
    font-size: var(--ant-font-size);
    box-sizing: border-box;
  }
  .ant-ribbon-wrapper-css-var::before, .ant-ribbon-wrapper-css-var::after, .ant-ribbon-css-var, .ant-ribbon-content-css-var, .ant-ribbon-corner-css-var { box-sizing: border-box; }
  .ant-ribbon-css-var::before, .ant-ribbon-css-var::after, .ant-ribbon-content-css-var::before, .ant-ribbon-content-css-var::after, .ant-ribbon-corner-css-var::before, .ant-ribbon-corner-css-var::after { box-sizing: border-box; }
</style>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`ribbon-global-prefix:${config.getPrefixCls()}`} />{/if}<div bind:this={nativeElement} class={[
    `${prefix}-wrapper`,
    'ant-ribbon-wrapper-css-var',
    rootClassName,
    componentTheme.className,
    contextClasses.root,
    localClasses.root
  ]} style={untrack(() => rootStyle)} {@attach rootStyles}>
  {#if typeof children === 'function'}{@render children()}
  {:else if Array.isArray(children)}<RenderContent value={children} />
  {:else if typeof children !== 'boolean'}{children ?? ''}{/if}
  <div class={[
      prefix,
      'ant-ribbon-css-var',
      `${prefix}-placement-${placement}`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      isPreset && `${prefix}-color-${color}`,
      className,
      config.ribbon?.class,
      contextClasses.indicator,
      localClasses.indicator,
      indicatorHash
    ]} style={untrack(() => indicatorStyle)} {@attach indicatorStyles}>
    <span class={[`${prefix}-content`, 'ant-ribbon-content-css-var', contextClasses.content,
      localClasses.content]}
      style={untrack(() => contentStyle)} {@attach contentStyles}>{#if typeof text === 'function'}{@render text()}
      {:else if Array.isArray(text)}<RenderContent value={text} />
      {:else if typeof text !== 'boolean'}{text ?? ''}{/if}</span>
    <div class={[`${prefix}-corner`, 'ant-ribbon-corner-css-var']}
      style={untrack(() => color && !isPreset ? `color:${color}` : undefined)}
      {@attach cornerStyles}></div>
  </div>
</div>
