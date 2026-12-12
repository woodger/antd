<script lang="ts">
  import '../style/base.css';
  import './collapse.css';
  // Manages panel expansion and keyboard focus by key. Keyboard navigation skips unavailable
  // headers.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { useRuntimeStyles, useToken } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getCollapseHeightMotion } from '../motion/collapse-motion.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { getCollapsePrefixCss } from './collapse-prefix.engine';
  import CollapseItemView from './CollapseItemView.svelte';
  import { provideCollapse } from './collapse-context';
  import { encodeDomIdKey } from '../dom-id';
  import { useConfig } from '../config-provider/config-context';
  import {
    getCollapseFocusKey,
    getCollapseKeys,
    getCollapseTrigger,
    normalizeCollapseItems,
    toggleCollapseKey
  } from './collapse.engine';
  import type {
    CollapseActiveKey, CollapseExpandIconInfo, CollapseItem, CollapseProps, CollapseSemanticSlots
  } from './collapse.types';

  let {
    activeKey = $bindable<CollapseActiveKey | undefined>(),
    activeKey: providedActiveKey,
    nativeElement = $bindable(),
    ref = $bindable(),
    ...props
  }: CollapseProps = $props();
  let {
    items: sourceItems,
    defaultActiveKey,
    onChange,
    accordion = false,
    collapsible = 'header',
    expandIconPlacement,
    expandIcon,
    size,
    bordered = true,
    ghost = false,
    destroyOnHidden,
    headingLevel = 3,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    class: className = '',
    style,
    prefixCls,
    rootClassName,
    classNames,
    styles
  } = $derived(props);

  const config = useConfig();
  const componentTheme = useComponentTheme('Collapse');
  const tokens = useToken();
  const generatedId = $props.id();
  let localKeys = $state.raw<string[]>(untrack(() =>
    providedActiveKey === undefined ? getCollapseKeys(defaultActiveKey) : []
  ));
  const requestedKeys = $derived(providedActiveKey ?? localKeys);
  let root = $state<HTMLDivElement>();
  let reducedMotion = $state(false);
  let repairFocus = false;
  let repairKey: string | undefined;
  let retainedFocus: HTMLElement | undefined;
  let active = true;
  let prefix = $derived(config.getPrefixCls('collapse', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-collapse');
  let prefixCss = $derived(runtimeStyles && getCollapsePrefixCss(prefix));
  let placement = $derived(expandIconPlacement ?? 'start');
  let rootDestroy = $derived(destroyOnHidden ?? false);
  let motion = $derived(getCollapseHeightMotion(`${config.getPrefixCls()}-motion-collapse`, false));
  let resolvedExpandIcon = $derived(expandIcon ?? config.collapse?.expandIcon);
  let attributes = $derived(Object.fromEntries(Object.entries(props).filter(([name]) =>
    name.startsWith('aria-') || name.startsWith('data-')
  )));
  let semantics = $derived.by(() => {
    const info = { props: { ...props, activeKey: providedActiveKey, size: resolvedSize, bordered,
      expandIconPlacement: placement } };
    const contextClasses = config.collapse?.classNames;
    const contextStyles = config.collapse?.styles;
    const inheritedClasses = typeof contextClasses === 'function'
      ? contextClasses(info) : contextClasses;
    const inheritedStyles = typeof contextStyles === 'function'
      ? contextStyles(info) : contextStyles;
    const localClasses = typeof classNames === 'function' ? classNames(info) : classNames;
    const localStyles = typeof styles === 'function' ? styles(info) : styles;
    const classes: CollapseSemanticSlots = {};
    const slots: CollapseSemanticSlots<CSSStyle> = {};

    for (const slot of ['root', 'header', 'title', 'body', 'icon'] as const) {
      classes[slot] = [inheritedClasses?.[slot], localClasses?.[slot]].filter(Boolean).join(' ');
      slots[slot] = mergeInlineStyleLayers(
        inheritedStyles?.[slot],
        slot === 'root' ? config.collapse?.style : undefined,
        localStyles?.[slot],
        slot === 'root' ? style : undefined
      );
    }

    return { classes, styles: slots };
  });
  let rootId = $derived(id ?? `ant-collapse-${generatedId}`);
  let items = $derived(normalizeCollapseItems(sourceItems ?? []));
  let openKeys = $derived(getCollapseKeys(requestedKeys, accordion));
  let resolvedSize = $derived(size ?? config.componentSize);
  let region = $derived(accordion || items.length <= 6);

  provideCollapse({
    get prefix() { return prefix; },
    get direction() { return config.direction; },
    get headingLevel() { return headingLevel; },
    get collapsible() { return props.collapsible; },
    get destroyOnHidden() { return rootDestroy; },
    get motion() { return motion; },
    get motionEnabled() { return tokens.token.motion !== false && !reducedMotion; },
    get region() { return region; },
    get classes() { return semantics.classes; },
    get styles() { return semantics.styles; },
    get openKeys() { return openKeys; },
    get expandIcon() { return resolvedExpandIcon; },
    itemId,
    toggle,
    iconInfo: expandIconInfo
  });

  $effect(() => {
    const view = root?.ownerDocument.defaultView;
    if (!view) {
      return;
    }

    const preference = view.matchMedia('(prefers-reduced-motion: reduce)');
    // One listener also settles panels already leaving when the preference changes.
    function updateMotionPreference() {
      reducedMotion = preference.matches;
    }

    updateMotionPreference();
    return on(preference, 'change', updateMotionPreference);
  });

  $effect.pre(() => {
    const container = root;
    const current = items;
    const open = openKeys;
    const modes = current.map((item) => getCollapseTrigger(item, collapsible));
    repairFocus = false;
    retainedFocus = undefined;
    if (!container) {
      return;
    }

    const focused = container.ownerDocument.activeElement;
    if (focused === container) {
      repairKey = getCollapseFocusKey(current, undefined, open, collapsible);
      repairFocus = repairKey !== undefined;
      return;
    }

    const panels = Array.from(container.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement
        && element.hasAttribute(
          'data-collapse-key'
        )
    );
    const previous = panels.find((element) => element.contains(focused));
    if (!previous || !(focused instanceof HTMLElement)) {
      return;
    }

    const key = previous.dataset.collapseKey;
    const index = current.findIndex((item) => item.key === key);
    const trigger = previous.querySelector('[data-collapse-trigger]');
    const content = previous.querySelector(':scope > [data-collapse-panel]');
    const extra = previous.querySelector(':scope > [data-ant-collapse-part="header"] > [data-ant-collapse-part="extra"]');
    if (index === -1
      || focused === trigger
      && modes[index] === 'disabled'
      || content?.contains(
        focused
      )
      && !open.includes(
        key!
      )
      || extra?.contains(
        focused
      )
      && !current[index]?.extra) {
      repairFocus = true;
      repairKey = key;
    }
    else if (panels.length !== current.length
      || current.some(
        (item, position) => item.key !== panels[position]?.dataset.collapseKey
      )) {
      retainedFocus = focused;
    }
  });

  $effect(() => {
    const container = root;
    const target = getCollapseFocusKey(items, repairKey, openKeys, collapsible);
    const previous = retainedFocus;
    retainedFocus = undefined;
    if (!container) {
      return;
    }

    if (repairFocus) {
      repairFocus = false;
      untrack(() => focusHeader(target));
    }
    else if (previous?.isConnected
      && previous.getClientRects().length
      && !previous.matches(
        ':disabled'
      )
      && container.ownerDocument.activeElement === container.ownerDocument.body) {
      untrack(() => previous.focus({ preventScroll: true }));
    }
  });

  $effect.pre(() => {
    // A released owner leaves an empty local selection. Defaults belong to the initial mount.
    if (providedActiveKey !== undefined) localKeys = [];
  });

  onMount(() => {
    ref = root;

    return () => {
      nativeElement = undefined;
      ref = undefined;
    };
  });

  $effect(() => { nativeElement = root; });

  onDestroy(() => {
    active = false;
  });

  function itemId(key: string, kind: 'header' | 'panel' | 'label') {
    return `${rootId}-${kind}-${encodeDomIdKey(key)}`;
  }

  function focusHeader(key: string | undefined) {
    const panel = Array.from(root?.children ?? []).find(
      (element) => element instanceof HTMLElement && element.dataset.collapseKey === key
    );
    const button = panel?.querySelector<HTMLButtonElement>('[data-collapse-trigger]');
    (button && !button.disabled ? button : root)?.focus({ preventScroll: true });
  }

  function expandIconInfo(
    item: CollapseItem & { key: string },
    open: boolean,
    classNames: CollapseSemanticSlots,
    styles: CollapseSemanticSlots
  ): CollapseExpandIconInfo {
    const { key, label, ref: _ref, style: itemStyle, ...panelProps } = item;
    const wrapperStyle = itemStyle == null ? undefined : inlineStyleText(itemStyle);

    return {
      ...panelProps, ...('style' in item ? { style: wrapperStyle } : undefined),
      panelKey: key, header: label, isActive: open,
      accordion: props.accordion, collapsible: item.collapsible ?? props.collapsible,
      prefixCls: prefix, destroyOnHidden: item.destroyOnHidden ?? rootDestroy,
      classNames: { ...semantics.classes, ...classNames },
      styles: { root: inlineStyleText(semantics.styles.root), ...styles },
      onItemClick: key => {
        if (getCollapseTrigger(item, collapsible) !== 'disabled') toggle(key, undefined, item);
      }
    };
  }

  function toggle(key: string, event?: MouseEvent, sourceItem?: CollapseItem) {
    if (!active || event?.defaultPrevented) return;

    const item = items.find((entry) => entry.key === key);
    if (!item || getCollapseTrigger(item, collapsible) === 'disabled') {
      return;
    }

    const clickedItem = sourceItem ?? item;
    const next = toggleCollapseKey(requestedKeys, key, accordion);
    const boundKeys = [...next];
    const notify = onChange;
    const uncontrolled = providedActiveKey === undefined;

    activeKey = boundKeys;
    // An unbound prop retains the array through a proxy. A binding can keep it undefined.
    if (active && uncontrolled && providedActiveKey === undefined && activeKey !== undefined) {
      localKeys = boundKeys;
    }
    notify?.(next);
    clickedItem.onItemClick?.(key);
  }
</script>

<style>
  [data-ant-collapse] {
    min-width: 0;
    max-width: 100%;
    --ant-collapse-toggle-padding: var(--ant-collapse-header-padding);
    --ant-collapse-extra-spacing: var(--ant-padding);
  }
  [data-ant-collapse][data-size="small"] {
    --ant-collapse-toggle-padding: var(--ant-collapse-header-padding-sm);
    --ant-collapse-extra-spacing: var(--ant-padding-sm);
  }
  [data-ant-collapse][data-size="large"] {
    --ant-collapse-toggle-padding: var(--ant-collapse-header-padding-lg);
    --ant-collapse-extra-spacing: var(--ant-padding-lg);
  }
  .ant-collapse-empty {
    padding: var(--ant-padding-sm);
    color: var(--ant-color-text-description);
  }
  [data-ant-collapse]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: -3px;
  }
</style>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`collapse-prefix:${prefix}`} />{/if}<div {...attributes} bind:this={root} id={rootId} role="group" aria-label={ariaLabel}
  aria-labelledby={ariaLabelledby} tabindex="-1" dir={config.direction} data-ant-collapse
  data-ant-collapse-prefix={hasCustomPrefix ? prefix : undefined} data-size={resolvedSize}
  data-placement={placement} class={[
    prefix, 'ant-collapse-css-var', `${prefix}-icon-placement-${placement}`,
    resolvedSize !== 'medium' && `${prefix}-${resolvedSize}`,
    !bordered && `${prefix}-borderless`, ghost && `${prefix}-ghost`,
    config.direction === 'rtl' && `${prefix}-rtl`, config.collapse?.class, className,
    rootClassName, semantics.classes.root, componentTheme.className
  ]} style={inlineStyleText(componentTheme.style, semantics.styles.root) || undefined}>
  {#each items as item (item.key)}
    <CollapseItemView {item} />
  {:else}<div class="ant-collapse-empty">{config.locale.emptyText}</div>{/each}
</div>
