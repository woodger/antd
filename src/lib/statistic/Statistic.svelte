<script lang="ts">
  import '../style/base.css';
  import '../vendor/statistic.css';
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
    StatisticContent, StatisticProps, StatisticSemanticInfo, StatisticSemanticSlots,
    StatisticValueNodeProps, StatisticValueRenderResult
  } from './statistic.types';

  type ValueDisplay = { content: StatisticContent; }
    | { parts: ReturnType<typeof formatStatisticValue>; };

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
  let valueProps = $derived<StatisticValueNodeProps>({
    value, precision, decimalSeparator, groupSeparator, formatter, prefixCls: componentPrefix,
    class: [`${componentPrefix}-content-value`, semantic.classes.value].filter(Boolean).join(' '),
    style: semantic.styles.value
  });
  let view = $derived.by(() => {
    const slots = semantic;
    // Результат вычисляется до выбора Skeleton. Snippet монтируется только для видимого значения.
    const pending = loading;
    const renderer = valueRender;
    const custom = renderer && typeof renderer !== 'function'
      ? renderer.render(origin, valueProps) : undefined;

    return { ...slots, pending, custom };
  });
  let classes = $derived(view.classes);
  let slotStyles = $derived(view.styles);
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
  {@render valueSpan(valueProps, typeof formatter === 'function' ? { content: formatted } : { parts })}
{/snippet}

{#snippet origin()}
  {@render formatValueNode(valueProps)}
{/snippet}

{#snippet formatValueNode(props: StatisticValueNodeProps)}
  {@const format = props.formatter}
  {@const display = typeof format === 'function' ? { content: format(props.value) } : {
    parts: formatStatisticValue(
      props.value, props.precision, String(props.decimalSeparator), props.groupSeparator ?? ''
    )
  }}
  {@render valueSpan(props, display)}
{/snippet}

{#snippet valueSpan(props: StatisticValueNodeProps, display: ValueDisplay)}
  <span class={props.class} style={inlineStyleText(props.style) || undefined}>
    {#if 'content' in display}{@render content(display.content)}
    {:else if 'text' in display.parts}{display.parts.text}
    {:else}<span class={`${props.prefixCls}-content-value-int`}>{display.parts.integer}</span>{#if display.parts.decimal}<span class={`${props.prefixCls}-content-value-decimal`}>{display.parts.decimal}</span>{/if}{/if}
  </span>
{/snippet}

{#snippet renderedValue(result: StatisticValueRenderResult)}
  {#if Array.isArray(result)}
    {#each result as node}{@render renderedValue(node)}{/each}
  {:else if result && typeof result === 'object' && 'valueNode' in result}
    {@render formatValueNode({ ...valueProps, ...result.valueNode })}
  {:else if typeof result === 'function'}{@render result()}
  {:else if typeof result !== 'boolean'}{result}{/if}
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
  {#if view.pending}<Skeleton paragraph={false} active class={`${componentPrefix}-skeleton`} style={skeletonStyle} />
  {:else}
    <div class={[`${componentPrefix}-content`, classes.content]} style={inlineStyleText(slotStyles.content)}>
      {#if hasContent(prefix)}<span class={[`${componentPrefix}-content-prefix`, classes.prefix]}
        style={inlineStyleText(slotStyles.prefix) || undefined}>{@render content(prefix)}</span>{/if}
      {#if typeof valueRender === 'function'}{@render valueRender(valueNode)}
      {:else if valueRender}{@render renderedValue(view.custom)}
      {:else}{@render valueNode()}{/if}
      {#if hasContent(suffix)}<span class={[`${componentPrefix}-content-suffix`, classes.suffix]}
        style={inlineStyleText(slotStyles.suffix) || undefined}>{@render content(suffix)}</span>{/if}
    </div>
  {/if}
</div>
