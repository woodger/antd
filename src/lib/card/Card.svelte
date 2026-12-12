<script lang="ts">
  import '../style/base.css';
  import './card.css';
  import { onDestroy, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideCard } from './card-context';
  import { getCardActionIconCss, getCardPrefixCss } from './card-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { cardHasBody, cardHasContent, cardTabItems } from './card.engine';
  import { cardSemantics } from './card-semantic.engine';
  import { connectCardGrid } from './card.dom';
  import { createSkeletonFocus } from '../skeleton/skeleton.dom';
  import { connectFeedbackFocus } from '../feedback.dom';
  import Skeleton from '../skeleton/Skeleton.svelte';
  import Tabs from '../tabs/Tabs.svelte';
  import RenderContent from '../RenderContent.svelte';
  import type { CardContent, CardProps } from './card.types';

  let {
    children,
    title,
    extra,
    cover,
    actions,
    loading = false,
    hoverable = false,
    size,
    type,
    variant,
    containGrid,
    tabList,
    activeTabKey = $bindable(),
    activeTabKey: providedActiveTabKey,
    defaultActiveTabKey,
    tabBarExtraContent,
    tabProps = {},
    onTabChange,
    classNames,
    styles,
    class: className = '',
    rootClassName = '',
    style,
    prefixCls: customizePrefixCls,
    nativeElement = $bindable(),
    ...rest
  }: CardProps = $props();
  const config = useConfig();
  const variantContext = useVariant('card', () => ({ variant }));
  const componentTheme = useComponentTheme('Card');
  let prefixCls = $derived(config.getPrefixCls('card', customizePrefixCls));
  let rootPrefixCls = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefixCls !== 'ant-card' || rootPrefixCls !== 'ant');
  let prefixCss = $derived(runtimeStyles && getCardPrefixCss(prefixCls, rootPrefixCls));
  const iconPrefix = $derived(config.iconPrefixCls);
  const actionIconCss = $derived(
    runtimeStyles && actions?.length ? getCardActionIconCss(prefixCls, iconPrefix) : undefined
  );
  provideCard({ get prefixCls() { return prefixCls; } });
  const focus = createSkeletonFocus();
  let body = $state<HTMLDivElement>();
  let detectedGrid = $state(false);
  let mergedSize = $derived(size ?? config.explicitComponentSize);
  let mergedVariant = $derived(variantContext.variant);
  let hasGrid = $derived(containGrid ?? detectedGrid);
  let tabs = $derived(cardTabItems(tabList));
  const controlledTabKey = $derived(providedActiveTabKey ?? tabProps.activeKey);
  let retainedTabKey = $state<string>();
  let active = true;
  let info = $derived(
    {
      props: {
        ...rest,
        children,
        title,
        extra,
        cover,
        actions,
        loading,
        hoverable,
        size: mergedSize,
        type,
        variant: mergedVariant as CardProps['variant'],
        containGrid,
        tabList,
        activeTabKey: providedActiveTabKey,
        defaultActiveTabKey,
        tabBarExtraContent,
        tabProps,
        onTabChange,
        classNames,
        styles,
        class: className,
        rootClassName,
        style,
        prefixCls: customizePrefixCls
      }
    }
  );
  let semantic = $derived(cardSemantics(config.card, info.props));
  let classes = $derived(semantic.classes);
  let slots = $derived(semantic.styles);
  $effect(() => {
    if (nativeElement) {
      return connectFeedbackFocus(nativeElement);
    }
  });
  $effect(() => {
    const node = body;
    if (!node) {
      detectedGrid = false;
      return;
    }

    if (!loading) {
      return untrack(() => connectCardGrid(node, value => {
        detectedGrid = value;
      }));
    }
  });
  $effect.pre(() => {
    const node = body;
    const busy = loading;
    if (node)
      untrack(() => focus.update(node, node, busy));
  });
  onDestroy(() => {
    active = false;
    focus.destroy();
  });

  $effect.pre(() => {
    const key = controlledTabKey;
    if (!tabList) {
      retainedTabKey = undefined;
    }
    else if (key !== undefined) {
      retainedTabKey = key;
    }
  });

  /** Uses the last accepted key as the fallback for the mounted Tabs. */
  function readTabKey() {
    return controlledTabKey ?? retainedTabKey;
  }

  /** Publishes the binding request and keeps accepted uncontrolled selections for these Tabs. */
  function writeTabKey(key: string | undefined) {
    const controlled = controlledTabKey !== undefined;
    if (!controlled) {
      // Resolve any owner update before assigning a key the bindable value still has cached.
      untrack(() => activeTabKey);
    }

    activeTabKey = key;
    if (active && !controlled && tabList && providedActiveTabKey === undefined && activeTabKey === key) {
      retainedTabKey = key;
    }
  }
</script>

<style>
  [data-ant-card-part="body"]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: -2px;
  }
  [data-ant-card-loading] > [data-ant-card-part="body"] :global(.ant-skeleton-host) { width: 100%; }
  [data-ant-card-root] :global([data-ant-card-head-tabs] [data-ant-tabs-part="empty"]) { display: none; }
  @media (prefers-reduced-motion: reduce) { [data-ant-card-root], [data-ant-card-root] :global(:is([data-ant-card-grid], .ant-card-grid)) { transition: none; } }
</style>

{#snippet value(node: CardContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node ?? ''}{/if}
{/snippet}
{#if prefixCss}<ThemeScopeStyle
  css={prefixCss} scope={`card-prefix:${prefixCls}:${rootPrefixCls}`} />{/if}{#if actionIconCss}<ThemeScopeStyle
  css={actionIconCss} scope={`card-action-icons:${prefixCls}:${iconPrefix}`} />{/if}<div {...rest} bind:this={nativeElement} dir={config.direction}
  data-ant-card-root data-ant-card-loading={loading || undefined}
  data-ant-card-prefix={hasCustomPrefix ? prefixCls : undefined}
  data-ant-card-global={hasCustomPrefix ? rootPrefixCls : undefined}
  data-ant-card-icon-prefix={iconPrefix === defaultIconPrefix ? undefined : iconPrefix}
  data-ant-contain-grid={containGrid === false ? 'false' : undefined}
  class={[
      prefixCls,
      'ant-card-css-var',
      componentTheme.className,
      config.card?.class,
      loading && `${prefixCls}-loading`,
      mergedVariant !== 'borderless' && `${prefixCls}-bordered`,
      hoverable && `${prefixCls}-hoverable`,
      hasGrid && `${prefixCls}-contain-grid`,
      tabList?.length && `${prefixCls}-contain-tabs`,
      mergedSize === 'small' && `${prefixCls}-small`,
      type && `${prefixCls}-type-${type}`,
      config.direction === 'rtl' && `${prefixCls}-rtl`,
      className,
      rootClassName,
      classes.root
    ]}
  style={inlineStyleText(componentTheme.style, slots.root)}>
  {#if cardHasContent(title) || cardHasContent(extra) || tabList}
    <div class={[`${prefixCls}-head`, classes.header]} style={inlineStyleText(slots.header)}>
      <div class={`${prefixCls}-head-wrapper`}>
        {#if cardHasContent(title)}<div class={[`${prefixCls}-head-title`, classes.title]}
          style={inlineStyleText(slots.title) || undefined}>{@render value(title)}</div>{/if}
        {#if cardHasContent(extra)}<div class={[`${prefixCls}-extra`, classes.extra]}
          style={inlineStyleText(slots.extra) || undefined}>{@render value(extra)}</div>{/if}
      </div>
      {#if tabList}<Tabs size={mergedSize === 'small' ? 'small' : 'large'} {...tabProps}
        data-ant-card-head-tabs items={tabs}
        bind:activeKey={readTabKey, writeTabKey} defaultActiveKey={defaultActiveTabKey ?? tabProps.defaultActiveKey}
        {tabBarExtraContent} class={`${prefixCls}-head-tabs`} onChange={onTabChange} />{/if}
    </div>
  {/if}
  {#if cardHasContent(cover)}<div class={[`${prefixCls}-cover`, classes.cover]}
    style={inlineStyleText(slots.cover) || undefined}>{@render value(cover)}</div>{/if}
  {#if loading || cardHasBody(children)}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Holds focus while Skeleton replaces the content.) -->
    <div data-ant-card-part="body" bind:this={body} class={[`${prefixCls}-body`, classes.body]}
      style={inlineStyleText(slots.body)} tabindex="-1" aria-busy={loading || undefined}>
      {#if loading}<Skeleton active title={false} paragraph={{ rows: 4 }} />{:else}{@render value(children)}{/if}
    </div>
  {/if}
  {#if actions?.length}<ul class={[`${prefixCls}-actions`, classes.actions]}
    style={inlineStyleText(slots.actions) || undefined}>{#each actions as action, index (index)}<li style={`width:${100 / actions.length}%`}><span>{@render value(action)}</span></li>{/each}</ul>{/if}
</div>
