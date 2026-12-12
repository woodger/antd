<script lang="ts" generics="T = unknown, K extends ListyKey = ListyKey">
  import '../vendor/list-link-reset.css';
  import '../vendor/listy.css';
  import { tick, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { captureListyFocus } from './listy.dom';
  import { listyItemHeight } from './listy.engine';
  import { getListyPrefixCss } from './listy-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { ListyKey, ListyProps, ListySemantic } from './listy.types';
  import ListyRaw from './ListyRaw.svelte';
  import ListyVirtual from './ListyVirtual.svelte';

  let {
    ref = $bindable(),
    nativeElement = $bindable(),
    ...rawProps
  }: ListyProps<T, K> = $props();
  let {
    items = [],
    rowKey,
    itemRender,
    group,
    sticky,
    height,
    virtual,
    onScroll,
    onscroll,
    classNames,
    styles,
    prefixCls: customizePrefixCls,
    class: className,
    rootClassName,
    style,
    ...attributes
  } = $derived(rawProps);

  const config = useConfig();
  let prefixCls = $derived(config.getPrefixCls('listy', customizePrefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getListyPrefixCss(prefixCls));
  const tokens = useDesignTokenContext();
  const componentTheme = useComponentTheme('Listy');
  let contextClasses = $derived(resolve(config.listy?.classNames));
  let localClasses = $derived(resolve(classNames));
  let contextStyles = $derived(resolve(config.listy?.styles));
  let localStyles = $derived(resolve(styles));
  let mergedClasses = $derived({
    root: joinClasses([config.listy?.class, contextClasses.root, localClasses.root,
      rootClassName, className, 'ant-listy-css-var', componentTheme.className]),
    item: joinClasses([contextClasses.item, localClasses.item]),
    groupHeader: joinClasses([contextClasses.groupHeader, localClasses.groupHeader])
  });
  let mergedStyles = $derived({
    root: mergeInlineStyleLayers(
      componentTheme.style,
      tokens.enabled ? 'line-height:var(--ant-line-height)' : undefined,
      contextStyles.root,
      config.listy?.style,
      localStyles.root,
      style
    ),
    item: mergeInlineStyleLayers(contextStyles.item, localStyles.item),
    groupHeader: mergeInlineStyleLayers(contextStyles.groupHeader, localStyles.groupHeader)
  });
  let forwarded = $derived(Object.fromEntries(Object.entries(attributes).filter(([name]) =>
    name === 'id' || name === 'role' || name === 'tabindex'
      || name.startsWith('aria-') || name.startsWith('data-')
  )));
  let shared = $derived({
    items,
    rowKey,
    itemRender,
    group,
    sticky,
    height,
    itemHeight: tokens.enabled ? listyItemHeight(tokens.state.token) : config.theme.compact ? 36 : 46,
    prefixCls,
    direction: config.direction,
    classNames: mergedClasses,
    styles: mergedStyles,
    onScroll: onScroll ?? onscroll,
    attributes: { ...forwarded, 'data-ant-listy': '', 'data-ant-listy-prefix': prefixCls }
  });

  function joinClasses(values: (string | undefined)[]) {
    return values.filter(Boolean).join(' ') || undefined;
  }

  /** Resolves semantic callbacks against the raw consumer props before applying defaults. */
  function resolve<Value>(value: ListySemantic<Value> | undefined) {
    return (typeof value === 'function' ? value({ props: { ...rawProps } }) : value) ?? {};
  }

  $effect.pre(() => {
    void items;
    void rowKey;
    void group;
    const root = nativeElement;
    if (!root) {
      return;
    }
    const restore = untrack(() => captureListyFocus(root));
    let active = true;
    void tick().then(() => {
      if (active && nativeElement === root) restore?.();
    });
    return () => { active = false; };
  });
</script>

<style>
  :global([data-ant-listy] :focus-visible) {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 2px;
  }
  /* The prefix stylesheet is added to the head after the bundle. Native reduced motion still takes precedence. */
  @media (prefers-reduced-motion: reduce) { :global([data-ant-listy][data-ant-listy-prefix] [data-ant-listy-item]) { transition: none; } }
</style>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`listy-prefix:${prefixCls}`} />{/if}{#if virtual ?? config.virtual ?? false}
  <ListyVirtual {...shared} bind:ref bind:nativeElement />
{:else}
  <ListyRaw {...shared} bind:ref bind:nativeElement />
{/if}
