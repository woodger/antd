<script lang="ts">
  import '../vendor/tabs.css';
  import '../vendor/tabs-editable.css';
  import '../vendor/tabs-layout.css';
  import '../vendor/tabs-overflow.css';
  import '../vendor/tabs-overflow-motion.css';
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import TabsPanel from './TabsPanel.svelte';
  import TabsEditIcon from './TabsEditIcon.svelte';
  import TabsNav from './TabsNav.svelte';
  import EllipsisIcon from '../icon/EllipsisIcon.svelte';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getTabsPrefixCss } from './tabs-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { tabsBarStyleLayers, tabsBarStyleText, tabsSemantics } from './tabs-semantic.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { getTabsAnimation } from './tabs-motion.engine';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { getTabsClickEvent } from './tabs.dom';
  import { isTabsMobileDevice } from './tabs-overflow.engine';
  import type {
    TabsDefaultTabBarContent, TabsNavApi, TabsNavContext, TabsTabBarContent, TabsTabBarProps
  } from './tabs-nav.types';
  import {
    getTabsActiveKey,
    getTabsItemId,
    getTabsPlacement,
    normalizeTabsItems
  } from './tabs.engine';
  import type { TabsProps } from './tabs.types';

  let {
    items: sourceItems = [],
    activeKey = $bindable<string | undefined>(),
    activeKey: providedActiveKey,
    defaultActiveKey,
    onChange,
    onTabClick,
    onTabScroll,
    indicator,
    type,
    animated,
    onEdit,
    hideAdd,
    addIcon,
    removeIcon,
    locale,
    more,
    moreIcon,
    tabPlacement,
    centered,
    tabBarGutter,
    tabBarStyle,
    size,
    destroyOnHidden,
    tabBarExtraContent,
    renderTabBar,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    class: className,
    rootClassName,
    classNames,
    styles,
    style,
    prefixCls: customizePrefixCls,
    nativeElement = $bindable<HTMLDivElement>(),
    ...rest
  }: TabsProps = $props();

  const config = useConfig();
  let getPopupContainer = $derived(rest.getPopupContainer);
  let popupContainer = $derived(Object.hasOwn(rest, 'getPopupContainer')
    ? getPopupContainer : config.getPopupContainer);
  const navigationDirection = $derived(Object.hasOwn(rest, 'direction')
    ? rest.direction ?? 'ltr' : config.direction);
  const rtl = $derived(navigationDirection === 'rtl');
  let attributes = $derived.by(() => {
    const {
      getPopupContainer: _container, direction: _direction, onwheel: _wheel, ...attributes
    } = rest;
    return attributes;
  });
  const componentTheme = useComponentTheme('Tabs');
  let prefixCls = $derived(config.getPrefixCls('tabs', customizePrefixCls));
  let rootPrefixCls = $derived(config.getPrefixCls());
  const iconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefixCls !== 'ant-tabs' || rootPrefixCls !== 'ant'
    || iconPrefix !== undefined);
  const prefixCss = $derived(runtimeStyles && getTabsPrefixCss(prefixCls, rootPrefixCls, iconPrefix));
  const prefixScope = $derived(`tabs-prefix:${prefixCls}:${rootPrefixCls}`
    + (iconPrefix === undefined ? '' : `:${iconPrefix}`));
  const designTokens = useToken();
  const generatedId = $props.id();
  const initialDefault = untrack(() => defaultActiveKey);
  let fallbackKey = $state(initialDefault);
  let root = $derived(nativeElement);
  let body = $state<HTMLDivElement>();
  let mobileDevice = $state(false);
  const navigations = new Set<TabsNavApi>();
  let mobile = $state(false);
  let repairFocus = $state(false);
  let retainedFocus: HTMLElement | undefined;
  let active = true;
  let rootId = $derived(id ?? `ant-tabs-${generatedId}`);
  let items = $derived(normalizeTabsItems(sourceItems));
  let uncontrolledKey = $state<string>();
  let controlledIndex: number | undefined;
  let acceptedBindingWrite = false;
  // Writing a bindable prop requests a key. Its owner still controls the displayed selection.
  const currentKey = $derived(providedActiveKey ?? uncontrolledKey);
  let selectedKey = $derived(getTabsActiveKey(items, currentKey ?? fallbackKey));
  let resolvedSize = $derived(size ?? config.componentSize);
  let rootDestroy = $derived(destroyOnHidden ?? false);
  // Ant Design maps logical placement before applying the local rc-tabs direction.
  let placement = $derived(getTabsPlacement(
    tabPlacement ?? 'top',
    config.direction,
    mobile
  ));
  let editable = $derived(type === 'editable-card');
  let animation = $derived(getTabsAnimation(animated, prefixCls));
  let semanticProps = $derived({
    ...rest,
    items: items.map(item => ({ ...item, destroyOnHidden: item.destroyOnHidden })),
    activeKey: currentKey,
    defaultActiveKey,
    onChange,
    onTabClick,
    onTabScroll,
    indicator,
    type,
    animated,
    onEdit,
    hideAdd,
    addIcon,
    removeIcon,
    locale,
    more,
    moreIcon,
    getPopupContainer,
    tabPlacement: tabPlacement === undefined ? undefined
      : getTabsPlacement(tabPlacement, config.direction),
    centered,
    tabBarGutter,
    tabBarStyle,
    size: size ?? config.explicitComponentSize,
    destroyOnHidden,
    tabBarExtraContent,
    renderTabBar,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    class: className,
    rootClassName,
    classNames,
    styles,
    style,
    prefixCls: customizePrefixCls
  });
  let semantics = $derived(tabsSemantics(config.tabs, classNames, styles, semanticProps));
  let classes = $derived(semantics.classes);
  let slots = $derived(semantics.styles);

  $effect(() => {
    const media = window.matchMedia('(max-width: 575px)');
    const update = () => {
      mobile = media.matches;
    };

    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });

  $effect(() => {
    mobileDevice = isTabsMobileDevice(window.navigator.userAgent);
  });

  const navContext: TabsNavContext = {
    get prefixCls() { return prefixCls; },
    get rootPrefixCls() { return rootPrefixCls; },
    get items() { return items; },
    get root() { return root; },
    get ownerId() { return rootId; },
    get rootPlacement() { return placement; },
    get centered() { return Boolean(centered); },
    get card() { return type === 'card' || editable; },
    get ariaLabel() { return ariaLabel; },
    get ariaLabelledby() { return ariaLabelledby; },
    get themeClassName() { return componentTheme.className; },
    get themeStyle() { return componentTheme.inheritedStyle; },
    get defaultMoreIcon() { return defaultMore; },
    register(api) {
      navigations.add(api);
      return () => { navigations.delete(api); };
    }
  };
  let resolvedMore = $derived({
    icon: config.tabs?.more?.icon ?? config.tabs?.moreIcon ?? moreIcon ?? defaultMore,
    transitionName: `${rootPrefixCls}-slide-up`,
    ...more
  });
  let authoredBar = $derived<TabsTabBarProps<CSSStyle>>({
    id: rootId,
    activeKey: selectedKey,
    animated: animation,
    tabPosition: placement,
    rtl,
    mobile: mobileDevice,
    editable: editable ? {
      onEdit: (action, info) => onEdit?.(action === 'add' ? info.event : info.key!, action),
      showAdd: hideAdd !== true,
      addIcon: (addIcon ?? config.tabs?.addIcon) || defaultAdd,
      removeIcon: removeIcon ?? config.tabs?.removeIcon ?? defaultRemove
    } : undefined,
    locale,
    more: resolvedMore,
    tabBarGutter,
    onTabClick: activate,
    onTabScroll,
    extra: tabBarExtraContent,
    style: tabBarStyle,
    getPopupContainer: popupContainer,
    popupClassName: classes.popup.root || undefined,
    indicator: {
      size: indicator?.size ?? config.tabs?.indicator?.size,
      align: indicator?.align ?? config.tabs?.indicator?.align
    },
    classNames: {
      ...classes,
      popup: classes.popup.root || undefined
    },
    styles: { ...slots, popup: slots.popup.root }
  });
  let bar = $derived(tabsBarStyleText(authoredBar));

  $effect.pre(() => {
    if (providedActiveKey !== undefined) {
      const selected = selectedKey;
      controlledIndex = items.findIndex(item => item.key === selected);
      uncontrolledKey = undefined;
    }
    else if (controlledIndex !== undefined) {
      // Refresh the bindable value before another activation can assign a previously cached key.
      untrack(() => activeKey);

      if (acceptedBindingWrite) {
        fallbackKey = initialDefault;
      }
      else {
        // rc-tabs recovers the last selected position in the current list on release.
        const current = items;
        const index = Math.max(0, Math.min(controlledIndex, current.length - 1));
        const key = current[index]?.key;
        fallbackKey = getTabsActiveKey(current, key);
      }
      controlledIndex = undefined;
    }
  });

  $effect.pre(() => {
    const panels = body;
    const key = selectedKey;
    const current = items;
    retainedFocus = undefined;
    if (!panels) {
      return;
    }

    const focused = panels.ownerDocument.activeElement;
    const popupOwner = focused instanceof Element
      ? focused.closest<HTMLElement>('[data-tabs-popup-owner]')?.dataset.tabsPopupOwner : undefined;
    const ownedRoot = popupOwner ? panels.ownerDocument.getElementById(popupOwner) : null;
    const panel = Array.from(panels.children).find(element =>
      element.contains(focused) || element.contains(ownedRoot));
    if (!(panel instanceof HTMLElement)) {
      return;
    }

    if (panel.dataset.tabsKey !== key) {
      repairFocus = true;
    }
    else if (focused instanceof HTMLElement) {
      const keys = Array.from(panels.children, element => (element as HTMLElement).dataset.tabsKey);
      if (current.length !== keys.length || current.some((item, index) => item.key !== keys[index]))
        retainedFocus = focused;
    }
  });

  $effect(() => {
    const key = getTabsActiveKey(items, selectedKey);
    const previous = retainedFocus;
    retainedFocus = undefined;
    if (!body) {
      return;
    }

    if (repairFocus) {
      repairFocus = false;
      untrack(() => focusTab(key));
    }
    else if (previous?.isConnected && previous.getClientRects().length
      && !previous.matches(':disabled')
      && body.ownerDocument.activeElement === body.ownerDocument.body) {
      untrack(() => previous.focus({ preventScroll: true }));
    }
  });

  onDestroy(() => { active = false; });

  /** Lets the authored root listener cancel wheel navigation before Tabs consumes the event. */
  function handleWheel(event: WheelEvent & { currentTarget: HTMLDivElement; }) {
    rest.onwheel?.call(event.currentTarget, event);
    if (event.defaultPrevented || event.ctrlKey) {
      return;
    }

    for (const navigation of navigations) {
      if (navigation.scrollWheel(event)) {
        return;
      }
    }
  }

  function focusTab(key: string | undefined) {
    for (const navigation of navigations) {
      if (navigation.element?.isConnected) {
        navigation.focusTab(key);
        return;
      }
    }
  }

  function itemId(key: string, kind: 'tab' | 'panel') {
    return getTabsItemId(rootId, key, kind);
  }

  /** Captures props without mounting a bar until the returned content uses it. */
  function createDefaultTabBar(
    props: TabsTabBarProps, wrap?: Snippet<[bar: Snippet]>
  ): TabsDefaultTabBarContent {
    return { defaultTabBar: props, wrap };
  }

  function activate(key: string, sourceEvent: MouseEvent | KeyboardEvent) {
    if (!active) return;

    const event = getTabsClickEvent(sourceEvent, root);
    if (!event) {
      return;
    }
    if (event.defaultPrevented || !items.some((item) => item.key === key && !item.disabled)) {
      return;
    }

    const previousKey = selectedKey;
    const notify = onChange;
    onTabClick?.(key, event);
    if (!active
      || event.defaultPrevented
      || !items.some(
        (item) => item.key === key && !item.disabled
      )
      || key === previousKey) {
      return;
    }

    if (key !== selectedKey) {
      const previousOwnerKey = providedActiveKey;
      activeKey = key;

      if (active) {
        const ownerKey = providedActiveKey;
        // A binding can update the owner during assignment. A plain prop updates via callbacks.
        acceptedBindingWrite ||= ownerKey !== previousOwnerKey;

        if (ownerKey === undefined && activeKey === key) {
          uncontrolledKey = key;
        }
      }
    }
    notify?.(key);
  }
</script>

<style>
  [data-ant-tabs-root] {
    min-width: 0;
    max-width: 100%;
  }
  [data-ant-tabs-part="empty"] {
    padding: var(--ant-padding-sm);
    color: var(--ant-color-text-description);
  }
</style>

{#snippet defaultMore()}<EllipsisIcon />{/snippet}
{#snippet defaultAdd()}<TabsEditIcon name="plus" />{/snippet}
{#snippet defaultRemove()}<TabsEditIcon name="close" />{/snippet}
{#snippet defaultTabBar(props: TabsTabBarProps)}
  <TabsNav bar={tabsBarStyleLayers(props, authoredBar)} context={navContext} />
{/snippet}
{#snippet producedTabBar(content: TabsTabBarContent)}
  {#if Array.isArray(content)}
    {#each content as entry}{@render producedTabBar(entry)}{/each}
  {:else if content && typeof content === 'object' && 'defaultTabBar' in content}
    {@const { defaultTabBar: props, wrap } = content}
    {#if wrap}
      {#snippet barToWrap()}{@render defaultTabBar(props)}{/snippet}
      {@render wrap(barToWrap)}
    {:else}{@render defaultTabBar(props)}{/if}
  {:else if typeof content === 'function'}{@render content()}
  {:else if typeof content !== 'boolean'}{content}{/if}
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}<div {...attributes} bind:this={nativeElement} id={rootId} onwheel={handleWheel}
  dir={navigationDirection} data-ant-tabs-root
  data-ant-tabs-prefix={hasCustomPrefix ? prefixCls : undefined}
  data-ant-tabs-icon-prefix={iconPrefix}
  data-ant-tabs-global={hasCustomPrefix ? rootPrefixCls : undefined} class={[
    prefixCls,
    'ant-tabs-css-var',
    componentTheme.className,
    componentTheme.className && 'ant-tabs-source-theme',
    `${prefixCls}-${placement}`,
    (type === 'card' || editable) && `${prefixCls}-card`,
    editable && `${prefixCls}-editable ${prefixCls}-editable-card`,
    centered && `${prefixCls}-centered`,
    (resolvedSize === 'small' || resolvedSize === 'large') && `${prefixCls}-${resolvedSize}`,
    rtl && `${prefixCls}-rtl`,
    config.tabs?.class,
    className,
    rootClassName,
    classes.root
  ]} style={inlineStyleText(componentTheme.style, slots.root) || undefined}>
  {#if typeof renderTabBar === 'function'}{@render renderTabBar(bar, defaultTabBar)}
  {:else if renderTabBar}
    {@const content = renderTabBar.render(bar, createDefaultTabBar)}
    {@render producedTabBar(content)}
  {:else}<TabsNav bar={authoredBar} context={navContext} />{/if}
  <div class={`${prefixCls}-body-holder`}><div bind:this={body} class={[
    `${prefixCls}-body`,
    `${prefixCls}-body-${placement}`,
    animation.tabPane && `${prefixCls}-body-animated`,
    classes.body
  ]} style={inlineStyleText(slots.body) || undefined}>
    {#each items as item (item.key)}
      <TabsPanel {prefixCls} id={itemId(item.key, 'panel')} labelledBy={itemId(item.key, 'tab')} itemKey={item.key} active={selectedKey === item.key} children={item.children} forceRender={item.forceRender}
        destroyOnHidden={item.destroyOnHidden ?? rootDestroy}
        class={[classes.content, item.className].filter(Boolean).join(' ') || undefined}
        style={mergeInlineStyleLayers(slots.content, item.style) || undefined}
        motion={animation.tabPaneMotion} motionEnabled={designTokens.token.motion} />
    {:else}<div data-ant-tabs-part="empty" class={`${prefixCls}-empty`}>{config.locale.emptyText}</div>{/each}
  </div></div>
</div>
