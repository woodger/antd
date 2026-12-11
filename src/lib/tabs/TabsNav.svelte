<script lang="ts">
  // Routes tab focus and actions by key. Custom cells register for the same keyboard navigation.
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import TabsOverflow from './TabsOverflow.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { connectTabsNav, connectTabsScroll, revealTab } from './tabs.dom';
  import { getTabsIndicatorStyle, isTabsIndicatorStyleEqual } from './tabs-indicator.engine';
  import type { TabsIndicatorOffset, TabsIndicatorStyle } from './tabs-indicator.engine';
  import { connectTabsOverflow } from './tabs-overflow.dom';
  import { getPopupActiveElement } from '../popup/popup.dom';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import {
    getTabsActiveKey,
    getTabsItemId,
    getTabsNavigationKey,
    isTabsItemRemovable
  } from './tabs.engine';
  import type { TabsContent, TabsExtraContent, TabsItem } from './tabs.types';
  import type { TabsNavContext, TabsTabAttributes, TabsTabBarProps } from './tabs-nav.types';

  let { bar, context }: { bar: TabsTabBarProps<CSSStyle>; context: TabsNavContext; } = $props();
  let prefixCls = $derived(context.prefixCls);
  let element = $state<HTMLDivElement>();
  let navRef = $derived(bar.ref);
  let viewport = $state<HTMLDivElement>();
  let list = $state<HTMLDivElement>();
  let activeOffset = $state<TabsIndicatorOffset>();
  let inkStyle = $state<TabsIndicatorStyle>();
  let operations = $state<HTMLDivElement>();
  let addButton = $state<HTMLButtonElement>();
  let hiddenKeys = $state<string[]>([]);
  let focusKey = $state<string | undefined>();
  let announcedKey = $state<string>();
  let repairFocus = $state(false);
  let retainedFocus: HTMLElement | undefined;
  let wheelAxis: 'x' | 'y' = 'y';
  let active = true;
  let root = $derived(context.root);
  let items = $derived(context.items);
  let selectedKey = $derived(bar.activeKey);
  let tabStop = $derived(getTabsActiveKey(items, focusKey ?? selectedKey));
  let announcement = $derived.by(() => {
    if (announcedKey === undefined) {
      return '';
    }

    const enabled = items.filter(item => !item.disabled);
    const index = enabled.findIndex(item => item.key === announcedKey);
    return index < 0 ? '' : `Tab ${index + 1} of ${enabled.length}`;
  });
  let vertical = $derived(bar.tabPosition === 'left' || bar.tabPosition === 'right');
  let rtl = $derived(bar.rtl);
  let editable = $derived(Boolean(bar.editable));
  let nestedNavigation = $derived(editable || Boolean(bar.children));
  let showAdd = $derived(editable && bar.editable?.showAdd !== false);
  let animation = $derived(bar.animated);
  let locale = $derived(bar.locale);
  let classes = $derived(bar.classNames ?? {});
  let slots = $derived(bar.styles ?? {});
  let ariaLabel = $derived(context.ariaLabel);
  let ariaLabelledby = $derived(context.ariaLabelledby);
  let inkBarStyle = $derived(inkStyle && Object.entries(inkStyle)
    .map(([key, value]) => `${key}:${typeof value === 'number' ? `${value}px` : value}`)
    .join(';'));
  let gutterStyle = $derived(bar.tabBarGutter === undefined ? undefined
    : `${vertical ? 'margin-top' : 'margin-inline-start'}:${bar.tabBarGutter}px`);
  let headerStyle = $derived(inlineStyleText(slots.header, bar.style) || undefined);
  let indicatorStyle = $derived(inlineStyleText(inkBarStyle, slots.indicator) || undefined);
  let removeStyle = $derived(inlineStyleText(slots.remove) || undefined);
  let extra = $derived(bar.extra);
  let extraLeft = $derived(isExtraSlots(extra) ? extra.left : undefined);
  let extraRight = $derived(isExtraSlots(extra) ? extra.right : extra);

  /** The source treats objects as side slots. A bare array has no left or right field. */
  function isExtraSlots(content: TabsExtraContent): content is Exclude<TabsExtraContent, TabsContent> {
    return content !== null && typeof content === 'object';
  }

  onMount(() => context.register({
    get element() { return element; },
    focusTab,
    scrollWheel
  }));

  /** Applies the dominant wheel delta to the native viewport on its current layout axis. */
  function scrollWheel(event: WheelEvent): boolean {
    const scroller = viewport;
    if (!scroller || !event.composedPath().includes(scroller)) {
      return false;
    }

    const magnitudeX = Math.abs(event.deltaX);
    const magnitudeY = Math.abs(event.deltaY);
    if (magnitudeX !== magnitudeY) {
      wheelAxis = magnitudeX > magnitudeY ? 'x' : 'y';
    }

    const range = vertical ? scroller.scrollHeight - scroller.clientHeight
      : scroller.scrollWidth - scroller.clientWidth;
    if (range <= 0) {
      return true;
    }

    event.preventDefault();
    const delta = wheelAxis === 'x' ? event.deltaX : event.deltaY;
    if (vertical) {
      scroller.scrollTop += delta;
    }
    else {
      scroller.scrollLeft += delta;
    }

    return true;
  }

  $effect(() => {
    const ref = navRef;
    const node = element;
    if (!ref || !node) {
      return;
    }

    untrack(() => ref(node));
    return () => untrack(() => ref(null));
  });

  $effect.pre(() => {
    const nav = list;
    const key = selectedKey;
    const available = items.filter((item) => !item.disabled);
    const canAdd = showAdd;
    const layoutChanged = nav?.hasAttribute('data-tabs-nested') !== nestedNavigation;
    retainedFocus = undefined;
    if (!nav) {
      return;
    }

    const currentKeys = Array.from(
      nav.querySelectorAll<HTMLElement>('[role="tab"]'),
      (element) => element.dataset.tabsKey
    );
    const moving = currentKeys.length !== items.length
      || items.some(
        (item, index) => item.key !== currentKeys[index]
      );
    const focused = nav.ownerDocument.activeElement;
    if (!canAdd && focused instanceof HTMLElement && root?.contains(focused)
      && focused.matches('[data-ant-tabs-part="nav-add"]')) {
      focusKey = undefined;
      repairFocus = true;
    }
    if (nav.contains(focused)) {
      if (focused === nav) {
        repairFocus = key !== undefined;
      }
      else if (focused instanceof HTMLElement) {
        const focusedKey = focused.dataset.tabsKey
          ?? focused.closest<HTMLElement>('[data-tabs-cell]')?.dataset.tabsCell;
        const adding = focused.matches('[data-ant-tabs-part="nav-add"]');
        const removing = focused.matches('[data-ant-tabs-part="tab-remove"]');
        const candidates = focused.matches('[role="tab"]') || adding || removing
          ? available : items;
        const item = candidates.find(item => item.key === focusedKey);
        if (focusedKey === undefined && !adding && !removing) {
          if (moving) retainedFocus = focused;
        }
        else if (adding ? !canAdd : !item || layoutChanged
          || removing && !isTabsItemRemovable(item, editable)) {
          focusKey = adding ? undefined : item?.key;
          repairFocus = true;
        }
        else if (moving) {
          retainedFocus = focused;
        }
      }
    }
  });

  $effect(() => {
    const nav = list;
    const key = getTabsActiveKey(items, focusKey ?? selectedKey);
    const previous = retainedFocus;
    retainedFocus = undefined;
    if (!nav) {
      return;
    }

    if (repairFocus) {
      repairFocus = false;
      untrack(() => focusTab(key));
    }
    // Moving keyed DOM retains the panel instance, but the browser drops focus.
    else if (previous?.isConnected
      && previous.getClientRects().length
      && !previous.matches(
        ':disabled'
      )
      && nav.ownerDocument.activeElement === nav.ownerDocument.body) {
      untrack(() => previous.focus({ preventScroll: true }));
    }
  });

  $effect(() => {
    const scroller = viewport;
    const isVertical = vertical;
    if (!scroller) {
      return;
    }

    return untrack(() => connectTabsScroll(scroller, isVertical, info => bar.onTabScroll?.(info)));
  });

  $effect(() => {
    const view = root?.ownerDocument.defaultView;
    const next = getTabsIndicatorStyle(activeOffset, vertical, rtl, bar.indicator);
    if (!view) {
      return;
    }

    const frame = view.requestAnimationFrame(() => {
      if (!isTabsIndicatorStyleEqual(inkStyle, next)) inkStyle = next;
    });
    return () => view.cancelAnimationFrame(frame);
  });

  $effect(() => {
    const container = root;
    const scroller = viewport;
    const nav = list;
    const selected = items.find((item) => item.key === selectedKey);
    const isVertical = vertical;
    const measureCells = nestedNavigation;

    if (container
      && scroller
      && nav) {
      return untrack(
        () => connectTabsNav(
          container,
          scroller,
          nav,
          {
            key: selected?.key,
            vertical: isVertical,
            measureCells,
            onIndicatorChange: next => activeOffset = next
          }
        )
      );
    }
  });

  onDestroy(() => {
    active = false;
  });

  $effect(() => {
    const scroller = viewport;
    const nav = list;
    const controls = operations;
    const add = addButton;
    const keys = items.map(item => item.key);
    const isVertical = vertical;
    const isRTL = rtl;
    if (!scroller || !nav || !controls) {
      return;
    }

    return untrack(() => connectTabsOverflow(scroller, nav, controls, add, {
      vertical: isVertical,
      rtl: isRTL,
      onChange: next => hiddenKeys = next.filter(key => keys.includes(key))
    }));
  });

  function itemId(key: string, kind: 'tab' | 'panel') {
    return getTabsItemId(bar.id, key, kind);
  }

  function focusTab(key: string | undefined, announce = false) {
    const nav = list;
    if (!nav) {
      return;
    }

    const tab = Array.from(nav.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (element) => element.dataset.tabsKey === key && !element.disabled
    );
    focusKey = tab?.dataset.tabsKey;
    (tab ?? nav).focus({ preventScroll: true });

    // Home and End can switch modality while leaving the same header focused.
    if (announce && tab && getPopupActiveElement(nav) === tab) {
      announcedKey = tab.dataset.tabsKey;
    }
    if (tab && viewport)
      revealTab(viewport, tab, vertical);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) {
      return;
    }
    if (event.target instanceof Element && event.target !== list
      && !event.target.closest('[role="tab"]')) {
      return;
    }
    if (event.target instanceof Element
      && event.target.closest('[data-ant-tabs-part="tab-remove"], [data-ant-tabs-part="nav-add"]')) {
      return;
    }

    if (editable && (event.key === 'Delete' || event.key === 'Backspace')) {
      const item = items.find(item => item.key === focusKey);
      if (item) void removeTab(item, event, true);
      return;
    }

    if (event.ctrlKey
      || event.metaKey
      || event.altKey) {
      return;
    }

    const forward = vertical
      ? 'ArrowDown'
      : rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    const direction = event.key === 'Home'
      ? 'first'
      : event.key === 'End'
        ? 'last'
        : event.key === forward ? 'next' : event.key === backward ? 'previous' : null;
    if (!direction) {
      return;
    }

    event.preventDefault();
    const key = getTabsNavigationKey(items, tabStop, direction);
    focusTab(key, true);
  }

  function handleFocusout(event: FocusEvent) {
    const nav = list;
    if (!nav) {
      return;
    }

    const resetFocus = (target: EventTarget | null) => {
      if (target instanceof Element && nav.contains(target) && target.closest('[role="tab"]')) {
        return;
      }
      focusKey = undefined;
      announcedKey = undefined;
    };

    if (event.relatedTarget !== null) {
      resetFocus(event.relatedTarget);
      return;
    }

    // A keyed update can briefly drop focus before the layout effect restores it.
    queueMicrotask(() => {
      if (active && list === nav) resetFocus(getPopupActiveElement(nav));
    });
  }

  function handleTabFocus(key: string, element: HTMLElement) {
    focusKey = key;
    announcedKey = element.matches(':focus-visible') ? key : undefined;
    if (viewport)
      revealTab(viewport, element.closest<HTMLElement>('[data-tabs-cell]') ?? element, vertical);
  }

  async function removeTab(item: TabsItem, event: MouseEvent | KeyboardEvent, moveFocus = false) {
    if (!isTabsItemRemovable(item, editable)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const enabled = items.filter(item => !item.disabled);
    const last = enabled.at(-1)?.key === item.key;
    const next = getTabsNavigationKey(items, tabStop, last ? 'previous' : 'next');
    bar.editable?.onEdit('remove', { key: item.key, event });
    if (!moveFocus) {
      return;
    }

    await tick();
    if (!active || !root) {
      return;
    }
    const focused = root.ownerDocument.activeElement;
    if (focused !== root.ownerDocument.body && !root.contains(focused)) {
      return;
    }

    focusTab(getTabsActiveKey(items, next));
  }

  function handleCellClick(item: TabsItem, event: MouseEvent) {
    if (event.target instanceof Element && event.target.closest('button')) {
      return;
    }
    bar.onTabClick(item.key, event);
  }

  function handleCellMouseDown(item: TabsItem, event: MouseEvent) {
    if (event.button === 1) void removeTab(item, event, true);
  }

  function tabAttributes(
    item: TabsItem,
    editing: boolean,
    first: boolean
  ): TabsTabAttributes & { type: 'button'; disabled?: boolean; } {
    return {
      type: 'button',
      role: 'tab',
      id: itemId(item.key, 'tab'),
      'data-tabs-key': item.key,
      'data-ant-tabs-part': editing ? 'tab-btn' : 'tab',
      'aria-controls': itemId(item.key, 'panel'),
      'aria-selected': selectedKey === item.key,
      disabled: item.disabled,
      tabindex: tabStop === item.key ? 0 : -1,
      style: editing ? undefined : inlineStyleText(first ? undefined : gutterStyle, slots.item)
        || undefined,
      class: editing ? `${prefixCls}-tab-btn` : [
        `${prefixCls}-tab`,
        classes.item,
        selectedKey === item.key && `${prefixCls}-tab-active`,
        item.disabled && `${prefixCls}-tab-disabled`
      ],
      onfocus: event => handleTabFocus(item.key, event.currentTarget),
      onclick: event => {
        if (bar.children) event.stopPropagation();
        bar.onTabClick(item.key, event);
      }
    };
  }

  function cellAttributes(item: TabsItem, first: boolean): TabsTabAttributes {
    return {
      role: 'presentation',
      'data-tabs-cell': item.key,
      'data-ant-tabs-part': 'tab',
      style: inlineStyleText(first ? undefined : gutterStyle, slots.item) || undefined,
      class: [
        `${prefixCls}-tab`,
        classes.item,
        selectedKey === item.key && `${prefixCls}-tab-active`,
        item.disabled && `${prefixCls}-tab-disabled`,
        focusKey === item.key && `${prefixCls}-tab-focus`,
        isTabsItemRemovable(item, editable) && `${prefixCls}-tab-with-remove`
      ],
      onclick: event => handleCellClick(item, event),
      onmousedown: event => handleCellMouseDown(item, event)
    };
  }
</script>

<style>
  :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] { min-width: 0; }
  :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-ant-tabs-part="nav-wrap"] {
    min-width: 0;
    overflow: auto;
    scrollbar-width: none;
    scroll-behavior: auto;
  }
  :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-tabs-overflow] {
    overscroll-behavior: contain;
  }
  /* Operations does not inherit the hidden inner Add's inline gutter. The upstream card gutter remains. */
  :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] :global([data-tabs-add-in-operations]) {
    margin-block: 0 !important;
    margin-right: 0 !important;
    margin-left: var(--ant-tabs-card-gutter) !important;
  }
  :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-ant-tabs-part="nav-list"] {
    flex: 0 0 auto;
    min-height: var(--ant-control-height);
  }
  /* Upstream tokens can set header height below the native minimum, including zero or undefined. */
  :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"][data-tabs-source-theme] [data-ant-tabs-part="nav-list"] { min-height: 0; }
  /* Upstream centered stretches a vertical list and keeps headings at the top. */
  :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-centered-vertical] [data-ant-tabs-part="nav-list"] { flex-grow: 1; }
  :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-root-placement="left"], :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-root-placement="right"] { max-width: 45%; }
  :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-root-placement="left"] [data-ant-tabs-part="nav-wrap"], :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-root-placement="right"] [data-ant-tabs-part="nav-wrap"] { max-height: min(400px, 60dvh); }
  :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-root-placement="left"] [data-ant-tabs-part="tab"], :global([data-ant-tabs-root]) > [data-ant-tabs-part="nav"][data-tabs-root-placement="right"] [data-ant-tabs-part="tab"] {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  :where(button[data-ant-tabs-part="tab"]) {
    appearance: none;
    margin: 0;
    font: inherit;
    text-align: inherit;
    flex: none;
  }
  button[data-ant-tabs-part="tab-btn"] {
    appearance: none;
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
    color: inherit;
    text-align: inherit;
    cursor: inherit;
  }
  button[data-ant-tabs-part="tab-btn"]:disabled { cursor: not-allowed; }
  button[data-ant-tabs-part="tab-btn"]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 1px;
  }
  :global([data-ant-tabs-root]) [data-ant-tabs-part="tab"]:focus-visible, [data-ant-tabs-part="nav-list"]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: -3px;
  }
  [data-tabs-focus-status] {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
  [data-ant-tabs-part="ink-bar"][hidden] { display: none; }
  @media (prefers-reduced-motion: reduce) {
    :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-ant-tabs-part="nav-list"], :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-ant-tabs-part="tab"], :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-ant-tabs-part="tab-btn"], :global([data-ant-tabs-root]) [data-ant-tabs-part="nav"] [data-ant-tabs-part="ink-bar"] {
      animation: none;
      transition: none;
    }
  }
</style>

{#snippet value(node: TabsContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node ?? ''}{/if}
{/snippet}

{#snippet tabLabel(item: TabsItem)}
  {#if item.icon}<span data-ant-tabs-part="tab-icon" class={`${prefixCls}-tab-icon`} aria-hidden="true">{@render value(item.icon)}</span>
  {:else if typeof item.icon === 'number'}{item.icon}{/if}<span data-ant-tabs-part="tab-label" class={`${prefixCls}-tab-label`}>{@render value(item.label)}</span>
{/snippet}

{#snippet tabButton(
  item: TabsItem,
  editing: boolean,
  attributes: TabsTabAttributes,
  overrides: TabsTabAttributes = {}
)}
  <button {...attributes} {...overrides}>
    {#if editing}
      {@render tabLabel(item)}
    {:else}
      <span data-ant-tabs-part="tab-btn" class={`${prefixCls}-tab-btn`}>{@render tabLabel(item)}</span>
    {/if}
  </button>
{/snippet}

<div data-ant-tabs-part="nav" class={[`${prefixCls}-nav`, bar.className, classes.header]} role="presentation" bind:this={element}
  data-tabs-source-theme={context.themeClassName ? '' : undefined}
  data-tabs-root-placement={context.rootPlacement}
  data-tabs-centered-vertical={context.centered && (context.rootPlacement === 'left' || context.rootPlacement === 'right') ? '' : undefined}
  style={headerStyle}>
  {#if extraLeft}<div data-ant-tabs-part="extra-content" class={`${prefixCls}-extra-content`}>{@render value(extraLeft)}</div>{/if}
  <div bind:this={viewport} data-ant-tabs-part="nav-wrap" class={`${prefixCls}-nav-wrap`}
    data-tabs-overflow={hiddenKeys.length ? '' : undefined}>
    <div bind:this={list} role="tablist" aria-label={ariaLabel} aria-labelledby={ariaLabelledby} aria-orientation={vertical ? 'vertical' : 'horizontal'} tabindex={tabStop === undefined ? 0 : undefined} data-ant-tabs-part="nav-list" class={`${prefixCls}-nav-list`} data-tabs-editable={editable ? '' : undefined} data-tabs-nested={nestedNavigation ? '' : undefined} onkeydown={handleKeydown} onfocusout={handleFocusout}>
      {#each items as item, index (item.key)}
        {@const attributes = nestedNavigation ? cellAttributes(item, index === 0)
          : tabAttributes(item, false, index === 0)}
        {#snippet node(overrides: TabsTabAttributes = {})}
        {#if nestedNavigation}
          <div {...attributes} {...overrides}>
            {@render tabButton(item, true, tabAttributes(item, true, index === 0))}
            {#if isTabsItemRemovable(item, editable)}
              <button type="button" data-ant-tabs-part="tab-remove" class={[`${prefixCls}-tab-remove`, classes.remove]}
                style={removeStyle} data-tabs-key={item.key}
                aria-label={locale?.removeAriaLabel || 'remove'}
                tabindex={selectedKey === item.key ? 0 : -1}
                onclick={event => { void removeTab(item, event); }}>
                {@render value(item.closeIcon || bar.editable?.removeIcon || '×')}
              </button>
            {/if}
          </div>
        {:else}{@render tabButton(item, false, attributes, overrides)}{/if}
        {/snippet}
        {#if bar.children}{@render bar.children(node, item, attributes)}{:else}{@render node()}{/if}
      {/each}
      {#if showAdd}
        <button bind:this={addButton} type="button" data-ant-tabs-part="nav-add" class={`${prefixCls}-nav-add`} aria-label={locale?.addAriaLabel || 'Add tab'}
          style={items.length ? gutterStyle : undefined}
          onclick={event => bar.editable?.onEdit('add', { event })}>
          {@render value(bar.editable?.addIcon)}
        </button>
      {/if}
      <div data-ant-tabs-part="ink-bar" class={[`${prefixCls}-ink-bar`, animation.inkBar && `${prefixCls}-ink-bar-animated`, classes.indicator]} aria-hidden="true"
        style={indicatorStyle}
        hidden={!activeOffset || context.card}></div>
    </div>
  </div>
  <TabsOverflow {prefixCls} rootPrefixCls={context.rootPrefixCls} bind:nativeElement={operations} rootId={bar.id} ownerId={context.ownerId}
    {editable} {locale} more={bar.more} mobile={bar.mobile} rtl={bar.rtl}
      defaultMoreIcon={context.defaultMoreIcon}
    removeIcon={bar.editable?.removeIcon ?? '×'}
    removeClassName={classes.remove} {removeStyle} popupStyle={slots.popup}
    themeClassName={context.themeClassName} themeStyle={context.themeStyle}
    popupClassName={bar.popupClassName} getPopupContainer={bar.getPopupContainer}
    tabBarGutter={bar.tabBarGutter}
    items={items.filter(item => hiddenKeys.includes(item.key))}
    panelId={key => itemId(key, 'panel')} onSelect={(key, event) => bar.onTabClick(key, event)}
    onRemove={(item, event) => { void removeTab(item, event); }}
    onUnavailable={() => focusTab(tabStop)} />
  {#if extraRight}<div data-ant-tabs-part="extra-content" class={`${prefixCls}-extra-content`}>{@render value(extraRight)}</div>{/if}
  <span data-tabs-focus-status role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
</div>
