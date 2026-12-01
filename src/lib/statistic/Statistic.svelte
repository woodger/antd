<script lang="ts">
  // Owns the semantic slots and number formatting. Loading replaces the value and keeps its title.
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { componentThemeVariables } from '../theme/theme-component-style.engine';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { formatStatisticValue } from './statistic.engine';
  import { mergeComponentSemanticLayers } from '../style/semantic-style.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { getStatisticPrefixCss } from './statistic-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import Skeleton from '../skeleton/Skeleton.svelte';
  import RenderContent from '../RenderContent.svelte';
  import type {
    StatisticContent, StatisticProps, StatisticSemanticInfo, StatisticSemanticSlots
  } from './statistic.types';

  let {
    value = 0,
    prefixCls,
    title,
    prefix,
    suffix,
    loading = false,
    precision,
    decimalSeparator = '.',
    groupSeparator = ',',
    formatter,
    valueRender,
    class: className = '',
    rootClassName = '',
    style,
    classNames,
    styles,
    nativeElement = $bindable(),
    ...rest
  }: StatisticProps = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('statistic', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-statistic');
  let prefixCss = $derived(runtimeStyles && getStatisticPrefixCss(componentPrefix));
  const componentTheme = useComponentTheme('Statistic');
  const designTokens = useDesignTokenContext();
  let skeletonPadding = $derived(componentThemeVariables('Skeleton', designTokens.state.token)
    ['--ant-padding'] ?? `${designTokens.state.token.padding}px`);
  // Upstream Skeleton has its own CSS variable root. The native host keeps its spacing.
  let skeletonStyle = $derived(designTokens.enabled
    ? `--ant-padding:${skeletonPadding}`
    : undefined);
  let semanticInfo = $derived<StatisticSemanticInfo>({
    props: {
      ...rest,
      value,
      prefixCls,
      title,
      prefix,
      suffix,
      loading,
      precision,
      decimalSeparator,
      groupSeparator,
      formatter,
      valueRender,
      class: className,
      rootClassName,
      style,
      classNames,
      styles
    }
  });
  let semantic = $derived(mergeComponentSemanticLayers<
    keyof StatisticSemanticSlots, StatisticSemanticInfo['props']
  >(
    config.statistic,
    semanticInfo.props,
    ['root', 'header', 'title', 'content', 'value', 'prefix', 'suffix']
  ));
  let classes = $derived(semantic.classes);
  let slotStyles = $derived(semantic.styles);
  let formatted = $derived(typeof formatter === 'function' ? formatter(value) : undefined);
  let parts = $derived(formatStatisticValue(value, precision, decimalSeparator, groupSeparator));

  function hasContent(content: StatisticContent | undefined) {
    return content !== undefined && content !== null && content !== false && content !== '';
  }
</script>

<style>
  .ant-statistic { --ant-statistic-title-font-size: var(--ant-font-size); }
  .ant-statistic-compact { --ant-statistic-content-font-size: 20px; }
</style>

{#snippet content(node: StatisticContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node}{/if}
{/snippet}

{#snippet valueNode()}
  <span class={[`${componentPrefix}-content-value`, classes.value]}
    style={inlineStyleText(slotStyles.value) || undefined}>
    {#if typeof formatter === 'function'}{@render content(formatted)}
    {:else if 'text' in parts}{parts.text}
    {:else}<span class={`${componentPrefix}-content-value-int`}>{parts.integer}</span>{#if parts.decimal}<span class={`${componentPrefix}-content-value-decimal`}>{parts.decimal}</span>{/if}{/if}
  </span>
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`statistic-prefix:${componentPrefix}`} />{/if}<div {...rest} bind:this={nativeElement} dir={config.direction}
  data-ant-statistic-prefix={hasCustomPrefix ? componentPrefix : undefined}
  class={[
      componentPrefix, 'ant-statistic-css-var',
      componentTheme.className,
      config.direction === 'rtl' && `${componentPrefix}-rtl`,
      config.theme.compact && 'ant-statistic-compact',
      config.statistic?.class,
      className,
      rootClassName,
      classes.root
    ]}
  style={inlineStyleText(componentTheme.style, slotStyles.root)}>
  {#if hasContent(title)}<div class={[`${componentPrefix}-header`, classes.header]}
    style={inlineStyleText(slotStyles.header) || undefined}><div
    class={[`${componentPrefix}-title`, classes.title]}
    style={inlineStyleText(slotStyles.title) || undefined}>{@render content(title)}</div></div>{/if}
  {#if loading}<Skeleton paragraph={false} active class={`${componentPrefix}-skeleton`} style={skeletonStyle} />
  {:else}
    <div class={[`${componentPrefix}-content`, classes.content]} style={inlineStyleText(slotStyles.content)}>
      {#if hasContent(prefix)}<span class={[`${componentPrefix}-content-prefix`, classes.prefix]}
        style={inlineStyleText(slotStyles.prefix) || undefined}>{@render content(prefix)}</span>{/if}
      {#if valueRender}{@render valueRender(valueNode)}{:else}{@render valueNode()}{/if}
      {#if hasContent(suffix)}<span class={[`${componentPrefix}-content-suffix`, classes.suffix]}
        style={inlineStyleText(slotStyles.suffix) || undefined}>{@render content(suffix)}</span>{/if}
    </div>
  {/if}
</div>
