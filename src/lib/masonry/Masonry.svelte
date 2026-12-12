<script lang="ts" generics="Data = unknown">
  import '../style/base.css';
  import '../vendor/masonry.css';
  import { tick, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { createBreakpoint } from '../grid/grid-breakpoint.model.svelte.js';
  import { getMasonryPrefixCss } from './masonry-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { serializeCssProperties } from '../style/inline-style.engine';
  import { getGridMediaQueries, gridGutters } from '../grid/grid.engine';
  import { captureMasonryFocus, createMasonryRuntime } from './masonry.dom';
  import {
    equalMasonryData,
    getMasonryColumns,
    getMasonryPositions,
    mergeMasonryEntries,
    type MasonryEntry,
    type MasonryHeight
  } from './masonry.engine';
  import type { MasonryItemType, MasonryProps, MasonrySemantic } from './masonry.types';
  import MasonryItem from './MasonryItem.svelte';

  let {
    children,
    prefixCls,
    items,
    itemRender,
    columns,
    gutter = 0,
    fresh = false,
    onLayoutChange,
    class: className,
    rootClassName,
    style,
    classNames,
    styles,
    nativeElement = $bindable()
  }: MasonryProps<Data> = $props();

  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('masonry', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-masonry');
  let prefixCss = $derived(runtimeStyles && getMasonryPrefixCss(componentPrefix));
  let widthVariable = $derived(
    `--${config.getPrefixCls().replace(/\./g, '')}-masonry-item-width`
  );
  const componentTheme = useComponentTheme('Masonry');
  const tokens = useDesignTokenContext();
  const breakpoint = createBreakpoint();
  let mediaQueries = $derived(tokens.enabled ? getGridMediaQueries(tokens.state.token) : undefined);
  // Upstream checks breakpoint order before attaching the browser observer, including during SSR.
  untrack(() => mediaQueries);
  let motionEnabled = $derived(!tokens.enabled || tokens.state.token.motion !== false);
  let mergedItems = $state.raw<MasonryItemType<Data>[]>([]);
  let heights = $state.raw<MasonryHeight[]>([]);
  let entries = $state.raw<MasonryEntry<Data>[]>([]);
  let itemColumns = $state.raw<(readonly [MasonryItemType<Data>, number])[]>([]);
  let runtime = $state.raw<ReturnType<typeof createMasonryRuntime<Data>>>();
  let columnCount = $derived(getMasonryColumns(columns, breakpoint.screens));
  let gutters = $derived(gridGutters(gutter, breakpoint.screens));
  let horizontalGutter = $derived(gutters[0] ?? 0);
  let verticalGutter = $derived(gutters[1] ?? horizontalGutter);
  // A string gutter uses the original `${value}px` interpolation and JavaScript addition without normalization.
  let layout = $derived(getMasonryPositions(heights, columnCount, verticalGutter as number));
  let positioned = $derived(mergedItems.map((item, index) => {
    const key = item.key ?? index;

    return {
      key: String(key),
      itemKey: key,
      item,
      index,
      position: layout.positions.get(key),
      visible: true
    };
  }));
  let info = $derived({
    props: {
      children,
      prefixCls,
      items,
      itemRender,
      columns: columnCount,
      gutter,
      fresh,
      onLayoutChange,
      class: className,
      rootClassName,
      style,
      classNames,
      styles,
      nativeElement
    }
  });

  const resolve = <Value,>(value: MasonrySemantic<Data, Value> | undefined) => typeof value === 'function'
    ? value(info) ?? {}
    : value ?? {};
  let contextClasses = $derived(resolve(config.masonry?.classNames));
  let localClasses = $derived(resolve(classNames));
  let contextStyles = $derived(resolve(config.masonry?.styles));
  let localStyles = $derived(resolve(styles));
  let rootStyle = $derived.by(() => {
    const layers = [contextStyles.root, config.masonry?.style, localStyles.root, style];
    const height = `${layout.height}px`;
    const heightLayer = layers.some(layer => typeof layer === 'object' && layer !== null)
      ? { height } : `height:${height}`;
    return inlineStyleText(componentTheme.style, heightLayer, ...layers);
  });

  function getItemStyle(entry: MasonryEntry<Data>) {
    const layers = [contextStyles.item, localStyles.item];
    const column = entry.position?.column ?? 0;
    const geometry = {
      [widthVariable]: `calc((100% + ${horizontalGutter}px) / ${columnCount})`,
      insetInlineStart: `calc(var(${widthVariable}) * ${column})`,
      width: `calc(var(${widthVariable}) - ${horizontalGutter}px)`,
      top: entry.position?.top,
      position: 'absolute'
    };
    if (layers.some(layer => typeof layer === 'object' && layer !== null)) {
      return inlineStyleText(...layers, geometry);
    }

    // Text styles have always reserved top for the measured offset, including before measurement.
    const { top, ...layout } = geometry;
    const topStyle = top === undefined ? undefined : `top:${top}px`;
    return inlineStyleText(...layers, { top: undefined }, serializeCssProperties(layout), topStyle);
  }

  function remove(key: string) {
    updateEntries(entries.filter(entry => entry.key !== key || entry.visible));
  }

  function updateEntries(next: MasonryEntry<Data>[]) {
    const host = nativeElement;
    const restore = host ? captureMasonryFocus(host) : undefined;
    entries = next;

    if (restore) {
      void tick().then(() => {
        if (nativeElement === host)
          restore();
      });
    }
  }

  $effect(() => { mergedItems = items ?? []; });
  $effect(() => breakpoint.connect(window, mediaQueries));

  $effect(() => {
    if (!nativeElement) {
      return;
    }

    const controller = createMasonryRuntime<Data>(nativeElement, value => { heights = value; });
    runtime = controller;

    return () => {
      controller.destroy();
      runtime = undefined;
    };
  });

  $effect(() => {
    const controller = runtime;
    const nextItems = mergedItems;
    const nextFresh = fresh;
    const nextColumns = columnCount;

    untrack(() => controller?.configure(nextItems, nextFresh, nextColumns));
  });

  $effect(() => {
    const next = positioned;

    untrack(() => updateEntries(mergeMasonryEntries(entries, next)));
  });

  $effect(() => {
    const next = positioned;

    untrack(() => {
      if (!onLayoutChange || !next.every(entry => entry.position)) {
        return;
      }

      const pairs = next.map(entry => [entry.item, entry.position!.column] as const);

      if (!equalMasonryData(itemColumns, pairs))
        itemColumns = pairs;
    });
  });

  $effect(() => {
    const pairs = itemColumns;

    untrack(() => {
      if (onLayoutChange && items && items.length === pairs.length)
        onLayoutChange(pairs.map(([item, column]) => ({ ...item, column })));
    });
  });
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`masonry-prefix:${componentPrefix}`} />{/if}<div
  bind:this={nativeElement}
  class={[
    componentPrefix,
    componentTheme.className,
    config.masonry?.class,
    contextClasses.root,
    localClasses.root,
    rootClassName,
    className,
    'ant-masonry-css-var',
    config.direction === 'rtl' && `${componentPrefix}-rtl`
  ]}
  data-ant-masonry-prefix={hasCustomPrefix ? componentPrefix : undefined}
  style={rootStyle}
>
  {#each entries as entry (entry.key)}
    <MasonryItem
      prefixCls={componentPrefix}
      {entry}
      {runtime}
      {motionEnabled}
      {itemRender}
      class={[contextClasses.item, localClasses.item].filter(Boolean).join(' ')}
      style={getItemStyle(entry)}
      onRemove={remove}
    />
  {/each}
</div>
