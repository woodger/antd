<script lang="ts">
  // Owns open and selected menu items. Keyboard handling uses the visible registered items.
  import '../vendor/menu.css';
  import '../vendor/menu-motion.css';
  import '../vendor/menu-link-reset.css';
  import '../vendor/menu-theme-scope.css';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import {
    buildMenuEntries,
    menuLevel,
    menuVisible,
    menuOpenKeys,
    menuSelection,
    menuKeyboardAction,
    menuItem,
    menuSubMenu,
    resolveMenuExpandIcon
  } from './menu.engine';
  import type { MenuEntry } from './menu.engine';
  import type { MenuProps, MenuClickInfo } from './menu.types';
  import { provideMenu, type MenuBranchHandlers } from './menu-context';
  import { takeDropdownMenu } from '../dropdown/dropdown-menu-context';
  import { getDropdownPrefixCss } from '../dropdown/dropdown-prefix.engine';
  import { isDropdownMenuKey } from '../dropdown/dropdown.engine';
  import { useConfig } from '../config-provider/config-context';
  import { useSider } from '../layout/layout-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import MenuList from './MenuList.svelte';
  import MenuSubMenu from './MenuSubMenu.svelte';
  import EllipsisIcon from '../icon/EllipsisIcon.svelte';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getMenuMotionCss, getMenuPrefixCss } from './menu-prefix.engine';
  import { createMenuPopupItemHover } from './menu-event.dom';
  import { menuSemantics } from './menu-semantic.engine';
  import { buildMenuMore, getMenuMoreKey } from './menu-overflow.engine';
  import { connectMenuOverflow, type MenuOverflowLayout } from './menu-overflow.dom';
  import { getPopupActiveElement } from '../popup/popup.dom';
  import { isNativeOutsidePress, watchPopupOutsidePress } from '../popup/popup-press.dom';

  let { nativeElement = $bindable(), ...menuProps }: MenuProps = $props();
  let {
    prefixCls: customizePrefixCls,
    items = [],
    mode = 'vertical',
    direction: _direction,
    theme = 'light',
    disabled = false,
    disabledOverflow = false,
    overflowedIndicator,
    overflowedIndicatorPopupClassName,
    selectedKeys,
    defaultSelectedKeys = [],
    multiple = false,
    selectable,
    _itemRole,
    openKeys,
    defaultOpenKeys = [],
    onOpenChange,
    onClick,
    onSelect,
    onDeselect,
    inlineIndent = 24,
    inlineCollapsed,
    forceSubMenuRender = false,
    motion,
    defaultMotions: _defaultMotions,
    triggerSubMenuAction = 'hover',
    subMenuOpenDelay = 0.1,
    subMenuCloseDelay = 0.1,
    builtinPlacements,
    classNames: _classNames,
    styles: _styles,
    expandIcon,
    itemIcon,
    tooltip,
    popupRender,
    class: className = '',
    rootClassName = '',
    style: _style,
    onkeydown,
    tabindex = 0,
    ...rest
  } = $derived(menuProps);

  const config = useConfig();
  const dropdownScope = takeDropdownMenu();
  const dropdown = dropdownScope?.context;
  let componentPrefix = $derived(config.getPrefixCls('menu', customizePrefixCls
    || (dropdown ? `${dropdown.prefixCls}-menu` : undefined)));
  let rootPrefix = $derived(config.getPrefixCls());
  const iconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  const runtimeStyles = useRuntimeStyles();
  const prefixCss = $derived.by(() => {
    if (!runtimeStyles) {
      return undefined;
    }

    if (!dropdown) return getMenuPrefixCss(componentPrefix, rootPrefix, iconPrefix);
    if (componentPrefix !== dropdown.menuPrefix) {
      return getDropdownPrefixCss(dropdown.prefixCls, rootPrefix, componentPrefix);
    }
  });
  const prefixScope = $derived(dropdown
    ? `dropdown-menu-prefix:${dropdown.prefixCls}:${rootPrefix}:${componentPrefix}`
    : `menu-prefix:${componentPrefix}:${rootPrefix}${iconPrefix === undefined ? '' : `:${iconPrefix}`}`);
  let motionCss = $derived(runtimeStyles && getMenuMotionCss(rootPrefix));
  let popupContainer = $derived(Object.hasOwn(rest, 'getPopupContainer')
    ? rest.getPopupContainer : config.getPopupContainer);
  let attributes = $derived.by(() => {
    const { getPopupContainer: _container, ...attributes } = rest;
    return attributes;
  });
  const componentTheme = useComponentTheme('Menu');
  const tokens = useToken();
  const sider = useSider();
  let resolvedCollapse = $derived(inlineCollapsed ?? (dropdown ? undefined : sider?.collapsed));
  let resolvedMode = $derived(dropdown ? 'vertical' : mode);
  let isSelectable = $derived(selectable ?? dropdownScope?.defaultSelectable ?? !dropdown);
  let semantics = $derived(menuSemantics(config.menu, {
    ...menuProps,
    // Semantic callbacks see the wrapper's overrides before the list applies its defaults.
    mode: dropdown ? resolvedMode : menuProps.mode,
    inlineCollapsed: resolvedCollapse,
    selectable: dropdown ? isSelectable : selectable,
    theme
  }));
  let resolvedExpandIcon = $derived(resolveMenuExpandIcon(
    expandIcon,
    dropdown && expandIcon === undefined ? undefined : config.menu?.expandIcon
  ));
  const generated = $props.id();
  let model = $derived(buildMenuEntries(items));
  let selected = $state.raw<string[]>(untrack(() => [...selectedKeys ?? defaultSelectedKeys]));
  let opened = $state.raw<string[]>(untrack(() => [...openKeys ?? defaultOpenKeys]));
  let actualSelected = $derived(selectedKeys ?? selected);
  let actualOpen = $derived(openKeys ?? opened);
  const hasOpenSubmenus = $derived(actualOpen.length > 0);
  const requestedCollapse = $derived(resolvedMode !== 'horizontal' && (resolvedCollapse ?? false));
  const requestedMode = $derived(requestedCollapse ? 'vertical' : resolvedMode);
  let collapsed = $state(untrack(() => requestedCollapse));
  let actualMode = $state(untrack(() => requestedMode));
  let responsive = $derived(actualMode === 'horizontal' && !disabledOverflow);
  let overflowLayout = $state.raw<MenuOverflowLayout>();
  let visibleCount = $derived(overflowLayout?.visibleCount ?? model.roots.length);
  let omitted = $derived(responsive ? model.roots.slice(visibleCount) : []);
  let showMore = $derived(responsive && overflowLayout?.hasWidth === true && omitted.length > 0);
  let indicator = $derived.by(() => {
    if (!Object.hasOwn(menuProps, 'overflowedIndicator')) {
      return defaultIndicator;
    }
    return overflowedIndicator === false || overflowedIndicator === null
      ? undefined : overflowedIndicator ?? '...';
  });
  let indicatorLabel = $derived(indicator === defaultIndicator || !indicator && indicator !== 0
    ? 'ellipsis' : undefined);
  let more = $derived(buildMenuMore({
    key: getMenuMoreKey(model.entries),
    label: indicator,
    disabled: !showMore,
    popupClassName: overflowedIndicatorPopupClassName,
    children: omitted.map(entry => entry.item)
  }, showMore ? omitted : []));
  let rootEntries = $derived(responsive
    ? [...model.roots.slice(0, visibleCount), ...showMore ? [more.root] : []]
    : model.roots);
  const submenuState = $derived({ keys: actualOpen, mode: actualMode, onOpenChange });
  const commandState = $derived({
    entries: model.entries,
    overflowEntries: showMore ? more.entries : undefined,
    selectedKeys: actualSelected,
    selectable: isSelectable,
    multiple,
    submenu: submenuState,
    onClick,
    onSelect,
    onDeselect
  });
  let committedCommand = untrack(() => commandState);
  let destroyed = false;

  let active = $state<string | null>(null);
  let dropdownFocusKey = $derived(dropdown ? resolveDropdownFocusKey(dropdown.activeKey ?? active)
    : null);
  let previousDropdownActiveKey = untrack(() => dropdown?.activeKey);
  let rootElement = $state<HTMLUListElement>();
  let mounted = $state(false);
  let reducedMotion = $state(false);
  const elements = new Map<string, HTMLElement>();
  const branchHandlers = new Map<string, MenuBranchHandlers>();
  const popupDismissals = new Set<{ batch: number; depth: number; dismiss: (target: Node) => void }>();
  let popupBatch = 0;
  let popupBatchPending = false;
  const popupItemHover = createMenuPopupItemHover();
  const handledKeys = new WeakSet<KeyboardEvent>();
  let keyboardFocusFrame: number | undefined;
  let keyboardFocusRevision = 0;
  let previousKeys = untrack(() => ({ selectedKeys, openKeys }));
  let inlineCache = untrack(() => [...actualOpen]);
  let previousDisabledOverflow = untrack(() => disabledOverflow);
  let overflowRevision = 0;

  onMount(() => { mounted = true; });

  $effect.pre(() => {
    // A retained Dropdown panel keeps its last visible Menu handlers while closed.
    if (!dropdown || dropdown.visible) committedCommand = commandState;
  });

  $effect(() => {
    const view = rootElement?.ownerDocument.defaultView;
    if (!view) {
      return;
    }

    const preference = view.matchMedia('(prefers-reduced-motion: reduce)');
    // One media listener controls motion for both surfaces of each submenu.
    function update() { reducedMotion = preference.matches; }
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });

  onDestroy(() => {
    destroyed = true;
    overflowRevision++;
    cancelKeyboardFocus();
    branchHandlers.clear();
    popupDismissals.clear();
    popupItemHover.clear();
  });

  $effect(() => {
    nativeElement = rootElement;
    return () => { nativeElement = undefined; };
  });

  $effect.pre(() => {
    const next = dropdown?.activeKey;
    if (previousDropdownActiveKey !== undefined && next === undefined) active = null;
    previousDropdownActiveKey = next;
  });

  $effect(() => {
    const element = rootElement;
    if (element && dropdown) {
      return dropdown.registerMenu({
        element,
        get focusKey() { return dropdownFocusKey; },
        isEnabled: key => isEnabled(navigationEntry(key)),
        focus: focusDropdown
      });
    }
  });

  $effect(() => {
    if (rootElement && responsive) {
      return connectMenuOverflow(rootElement, updateOverflowLayout);
    }
  });

  $effect(() => {
    const view = rootElement?.ownerDocument.defaultView;
    if (!view || !hasOpenSubmenus || actualMode === 'inline' || dropdown && !dropdown.visible) {
      return;
    }

    const press = watchPopupOutsidePress(view, {
      outsideEvents: 'mouse', outsidePointerPress: isNativeOutsidePress
    }, () => hasOpenSubmenus, dismissPopupBranches, { afterOwner: true });
    return press.disconnect;
  });

  $effect.pre(() => {
    const next = disabledOverflow;
    if (next === previousDisabledOverflow) {
      return;
    }

    previousDisabledOverflow = next;
    untrack(() => {
      // Read focus while the old row and overflow popup still own their elements.
      if (actualMode === 'horizontal') {
        scheduleOverflowFocus(focusedEntry());
      }
    });
  });

  function focusedEntry() {
    for (const [key, element] of elements) {
      const target = getPopupActiveElement(element);
      if (target && element.contains(target)) {
        return { key, element, target };
      }
    }
  }

  function updateOverflowLayout(next: MenuOverflowLayout) {
    if (next.visibleCount === overflowLayout?.visibleCount
      && next.hasWidth === overflowLayout.hasWidth) {
      return;
    }

    const focused = focusedEntry();
    overflowLayout = next;
    scheduleOverflowFocus(focused);
  }

  function scheduleOverflowFocus(focused: ReturnType<typeof focusedEntry>) {
    const revision = ++overflowRevision;
    if (!focused) {
      return;
    }

    const wasResponsive = responsive;
    void tick().then(() => {
      if (revision === overflowRevision && responsive === wasResponsive
        && actualMode === 'horizontal') {
        restoreOverflowFocus(focused);
      }
    });
  }

  function restoreOverflowFocus(focused: NonNullable<ReturnType<typeof focusedEntry>>) {
    const current = getPopupActiveElement(focused.element);
    const document = focused.element.ownerDocument;
    if (current && current !== focused.target && current !== document.body) {
      return;
    }

    const entry = navigationEntry(focused.key);
    if (entry && available(entry)) {
      if (current !== focused.target || elements.get(entry.key) !== focused.element) {
        focusItem(entry.key);
      }
    }
    else if (showMore && available(more.root)) {
      focusItem(more.root.key);
    }
    else {
      const replacement = menuLevel(rootEntries).find(available);
      if (replacement) {
        focusItem(replacement.key);
      }
    }
  }

  function navigationEntry(key: string) {
    return (showMore ? more.entries.get(key) : undefined) ?? model.entries.get(key);
  }

  $effect(() => {
    const nextKeys = { selectedKeys, openKeys };
    const nextMode = requestedMode;
    const nextCollapsed = requestedCollapse;

    untrack(() => {
      if (nextKeys.selectedKeys !== previousKeys.selectedKeys) {
        selected = [...nextKeys.selectedKeys ?? []];
      }
      if (nextKeys.openKeys !== previousKeys.openKeys) {
        opened = [...nextKeys.openKeys ?? []];
      }
      previousKeys = nextKeys;

      if (nextMode === actualMode && nextCollapsed === collapsed) {
        return;
      }

      // Rendering the mode first could mount a popup with discarded inline keys.
      actualMode = nextMode;
      collapsed = nextCollapsed;
      if (nextMode === 'inline') {
        opened = [...inlineCache];
        return;
      }

      opened = [];
      onOpenChange?.([]);
    });
  });

  $effect(() => {
    const keys = actualOpen;
    // Returning to inline with the same owner keys leaves the last inline cache intact.
    if (untrack(() => requestedMode) === 'inline') {
      inlineCache = [...keys];
    }
  });

  function id(key: string) {
    return `ant-menu-${generated}-${encodeURIComponent(key)}`;
  }

  function register(key: string, element: HTMLElement) {
    elements.set(key, element);
    return () => {
      if (elements.get(key) === element)
        elements.delete(key);
    };
  }

  function registerBranch(key: string, handler: MenuBranchHandlers) {
    branchHandlers.set(key, handler);
    return () => {
      if (branchHandlers.get(key) === handler) branchHandlers.delete(key);
    };
  }

  function registerPopupDismissal(depth: number, dismiss: (target: Node) => void) {
    const branch = { batch: popupBatch, depth, dismiss };
    popupDismissals.add(branch);

    // Popups mounted together follow Trigger's order: first-level surfaces before descendants.
    if (!popupBatchPending) {
      popupBatchPending = true;
      queueMicrotask(() => {
        popupBatch += 1;
        popupBatchPending = false;
      });
    }

    return () => { popupDismissals.delete(branch); };
  }

  function dismissPopupBranches(target: EventTarget | null) {
    if (!(target instanceof Node)) return;

    const branches = Array.from(popupDismissals);
    branches.sort((first, second) => first.batch - second.batch || first.depth - second.depth);
    for (const branch of branches) {
      if (popupDismissals.has(branch)) branch.dismiss(target);
    }
  }

  function hover(entry: MenuEntry, open: boolean, related: Node | null) {
    for (let current: MenuEntry | undefined = entry; current; current = current.parent) {
      branchHandlers.get(current.key)?.schedule(open, related);
    }
  }

  // Native events follow the physical DOM. The portal covers logical branches that path misses.
  function notifyPopupHover(
    entry: MenuEntry, event: MouseEvent, entering: boolean, surface: HTMLElement
  ) {
    const path = entering ? entry.path : [...entry.path].reverse();

    for (const key of path) {
      branchHandlers.get(key)?.notify(event, entering, surface);
    }
  }

  function setOpen(entry: MenuEntry, next: boolean) {
    if (destroyed) return;

    const branch = branchHandlers.get(entry.key);
    requestSubmenu(entry, next, submenuState);
    if (branch && branchHandlers.get(entry.key) === branch) branch.refreshContainer();
  }

  /** Перепроверяет хосты смонтированных веток после обновления владельца из обработчика. */
  function refreshSubmenuContainers() {
    if (destroyed) return;

    for (const branch of branchHandlers.values()) branch.refreshAfterOwnerUpdate();
  }

  function requestSubmenu(entry: MenuEntry, next: boolean, state: typeof submenuState) {
    const { keys: previous, mode, onOpenChange } = state;
    const keys = menuOpenKeys(previous, entry, next, mode);
    if (keys.length === previous.length && keys.every((key, index) => key === previous[index])) {
      return;
    }

    if (!destroyed) opened = keys;
    if (onOpenChange) {
      onOpenChange(keys);
      refreshSubmenuContainers();
    }
  }

  function click(entry: MenuEntry, event: MouseEvent | KeyboardEvent) {
    const item = menuItem(entry);
    if (destroyed || disabled || item.disabled || dropdown && !dropdown.canActivate(event)) {
      return;
    }

    const { onMouseEnter: _enter, onMouseLeave: _leave, ...itemData } = item;
    const info: MenuClickInfo = {
      key: entry.key,
      keyPath: [...entry.path].reverse(),
      domEvent: event,
      itemData
    };
    if (dropdown) {
      dropdown.runCommand(event, dispatch);
    }
    else {
      dispatch();
    }

    function dispatch() {
      dispatchCallbacks();
      refreshSubmenuContainers();
    }

    function dispatchCallbacks() {
      item.onClick?.(info);
      for (let parent = entry.parent; parent; parent = parent.parent) {
        if (dropdown && event.defaultPrevented) return;

        const branch = currentCommandBranch(parent);
        menuSubMenu(branch).onClick?.(info);
      }
      if (dropdown && event.defaultPrevented) return;

      completeCommand(entry.key, info, event);
    }
  }

  function currentCommandState() {
    return destroyed || dropdown && !dropdown.visible ? committedCommand : commandState;
  }

  function currentCommandBranch(branch: MenuEntry) {
    const { entries, overflowEntries } = currentCommandState();
    const current = overflowEntries?.get(branch.key) ?? entries.get(branch.key);
    if (current?.kind === 'submenu' && current.path.length === branch.path.length
      && current.path.every((key, index) => key === branch.path[index])) {
      return current;
    }

    return branch;
  }

  function completeCommand(key: string, info: MenuClickInfo, event: MouseEvent | KeyboardEvent) {
    // The root click and the selection it requests share one Menu render.
    const {
      selectable, selectedKeys, multiple, submenu, onClick, onSelect, onDeselect
    } = currentCommandState();
    const { keys: openKeys, mode, onOpenChange } = submenu;
    const closeSubmenus = !multiple && mode !== 'inline' && openKeys.length > 0;
    const previousSelection = selectable ? [...selectedKeys] : undefined;
    onClick?.(info);
    if (dropdown && event.defaultPrevented) return;

    dropdown?.closeCommand();
    if (previousSelection !== undefined) {
      const next = menuSelection(previousSelection, key, multiple);
      if (!destroyed) selected = next.keys;

      const detail = { ...info, selectedKeys: [...next.keys] };
      if (next.deselect) {
        onDeselect?.(detail);
      }
      else {
        onSelect?.(detail);
      }
    }
    if (closeSubmenus) {
      if (!destroyed) opened = [];
      onOpenChange?.([]);
    }
  }

  function titleClick(entry: MenuEntry, event: MouseEvent) {
    const submenu = menuSubMenu(entry);
    if (destroyed || disabled || submenu.disabled || dropdown && !dropdown.canActivate(event)) {
      return;
    }

    const inline = actualMode === 'inline';
    const toggles = inline || triggerSubMenuAction === 'click';
    const next = toggles && !actualOpen.includes(entry.key);
    // rc-trigger requests popup visibility before forwarding the title click.
    if (!inline && toggles) setOpen(entry, next);
    if (submenu.onTitleClick) {
      submenu.onTitleClick({ key: entry.key, domEvent: event });
      refreshSubmenuContainers();
    }
    if (inline) {
      // The title click fixes the toggle direction. The request uses the owner's current keys.
      const state = destroyed ? committedCommand.submenu : submenuState;
      requestSubmenu(entry, next, state);
    }
  }

  function focusItem(key: string) {
    const element = elements.get(key);
    if (!element?.isConnected) {
      return;
    }

    active = key;
    if (dropdown) {
      dropdown.focusRow(element);
      return;
    }
    const link = element.querySelector<HTMLAnchorElement>('a[href]');
    (link ?? element).focus({ preventScroll: true });
  }

  function isEnabled(entry: MenuEntry | undefined) {
    if (disabled || !entry) return false;
    return !('disabled' in entry.item && entry.item.disabled);
  }

  function available(entry: MenuEntry) {
    if (!isEnabled(entry)) {
      return false;
    }

    const element = elements.get(entry.key);
    return Boolean(element?.getClientRects().length && !element.closest('[inert]'));
  }

  function resolveDropdownFocusKey(key: string | null) {
    const entry = key === null ? undefined : navigationEntry(key);
    if (entry && isEnabled(entry)) {
      let ancestor = entry.parent;
      while (ancestor && isEnabled(ancestor) && actualOpen.includes(ancestor.key)) {
        ancestor = ancestor.parent;
      }
      if (!ancestor) return entry.key;
    }

    return menuLevel(rootEntries).find(isEnabled)?.key ?? null;
  }

  function focusDropdown(edge?: 'first' | 'last') {
    const preferred = dropdownFocusKey === null ? undefined : navigationEntry(dropdownFocusKey);
    const roots = visibleLevel(menuLevel(rootEntries));
    const target = edge === 'first' ? roots[0] : edge === 'last' ? roots.at(-1)
      : preferred && available(preferred) ? preferred : roots[0];
    if (target) focusItem(target.key);
    else rootElement?.focus({ preventScroll: true });
  }

  function visibleLevel(items: MenuEntry[], parent?: MenuEntry) {
    const visible = items.filter(available);
    if (parent && (menuSubMenu(parent).popupRender || popupRender)) {
      // A custom list can reorder rows while retaining their keys and paths.
      visible.sort(comparePopupItems);
    }
    return visible;
  }

  function comparePopupItems(first: MenuEntry, second: MenuEntry) {
    const left = elements.get(first.key);
    const right = elements.get(second.key);
    if (!left || !right) {
      return 0;
    }

    const position = left.compareDocumentPosition(right);
    if (!position || position & Node.DOCUMENT_POSITION_DISCONNECTED) {
      return 0;
    }
    return position & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1;
  }

  function cancelKeyboardFocus() {
    keyboardFocusRevision++;
    if (keyboardFocusFrame !== undefined) {
      cancelAnimationFrame(keyboardFocusFrame);
      keyboardFocusFrame = undefined;
    }
  }

  function enterKeyboardSubmenu(entry: MenuEntry) {
    cancelKeyboardFocus();
    const revision = keyboardFocusRevision;
    setOpen(entry, true);
    if (destroyed || revision !== keyboardFocusRevision) {
      return;
    }

    // rc-menu waits five frames for the list and moves DOM focus on the following frame.
    let remainingFrames = 5;

    function findChild() {
      keyboardFocusFrame = undefined;
      if (destroyed || revision !== keyboardFocusRevision) {
        return;
      }

      remainingFrames--;
      if (remainingFrames > 0) {
        keyboardFocusFrame = requestAnimationFrame(findChild);
        return;
      }

      if (!actualOpen.includes(entry.key)) {
        return;
      }

      const child = visibleLevel(menuLevel(entry.children), entry)[0];
      if (!child) {
        return;
      }

      const target = elements.get(child.key);
      keyboardFocusFrame = requestAnimationFrame(() => {
        keyboardFocusFrame = undefined;
        if (destroyed || revision !== keyboardFocusRevision || !actualOpen.includes(entry.key)
          || elements.get(child.key) !== target) {
          return;
        }

        focusItem(child.key);
      });
    }

    keyboardFocusFrame = requestAnimationFrame(findChild);
  }

  async function keyboard(entry: MenuEntry | null, event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || disabled
      || dropdown && !isDropdownMenuKey(event)) {
      return;
    }

    const action = menuKeyboardAction(
      actualMode,
      !entry?.parent,
      config.direction === 'rtl',
      event.key
    );
    const boundary = event.key === 'Home' || event.key === 'End';
    if (!action && !boundary) {
      return;
    }

    if (event.key.startsWith('Arrow') || boundary)
      event.preventDefault();

    if (boundary || action === 'previous' || action === 'next' || !entry) {
      const parent = entry?.parent;
      const candidates = actualMode === 'inline'
        ? menuVisible(rootEntries, actualOpen, true).filter(available)
        : visibleLevel(menuLevel(parent?.children ?? rootEntries), parent);
      const position = candidates.findIndex(item => item.key === entry?.key);
      const offset = action === 'previous' ? -1 : 1;
      const index = position < 0 ? (offset < 0 ? candidates.length - 1 : 0)
        : (position + offset + candidates.length) % candidates.length;
      const target = event.key === 'Home'
        ? candidates[0]
        : event.key === 'End' ? candidates.at(-1) : candidates[index];
      if (target) {
        cancelKeyboardFocus();
        focusItem(target.key);
      }
    }
    else if (entry.kind === 'submenu' && (action === 'children' || action === 'toggle')) {
      if (event.key === 'Enter') {
        event.preventDefault();
      }

      if (action === 'children') {
        enterKeyboardSubmenu(entry);
      }
      else {
        setOpen(entry, !actualOpen.includes(entry.key));
      }
    }
    else if (action === 'parent' && entry.parent) {
      cancelKeyboardFocus();
      const focusRevision = keyboardFocusRevision;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }

      setOpen(entry.parent, false);
      await tick();
      if (!destroyed && focusRevision === keyboardFocusRevision) {
        focusItem(entry.parent.key);
      }
    }
  }

  provideMenu({
    dropdown,
    registerPopup: dropdownScope?.registerPopup,
    get prefixCls() { return componentPrefix; },
    get rootPrefixCls() { return rootPrefix; },
    get iconPrefixCls() { return iconPrefix; },
    get rootClassName() { return rootClassName; },
    componentTheme,
    get semantics() { return semantics; },
    get expandIcon() { return resolvedExpandIcon; },
    get itemIcon() { return itemIcon; },
    get itemRole() { return _itemRole; },
    get tooltip() { return tooltip; },
    get tooltipCollapsed() { return Boolean(!dropdown && sider?.collapsed || resolvedCollapse); },
    get popupRender() { return popupRender; },
    get builtinPlacements() { return builtinPlacements; },
    get motion() { return mounted ? motion : undefined; },
    get motionReady() { return mounted; },
    get motionEnabled() {
      return mounted && tokens.token.motion !== false && !reducedMotion;
    },
    locked: false,
    exiting: false,
    get mode() {
      return actualMode;
    },
    get theme() {
      return theme;
    },
    get collapsed() {
      return collapsed;
    },
    get disabled() {
      return disabled;
    },
    get direction() {
      return config.direction;
    },
    get inlineIndent() {
      return inlineIndent;
    },
    get selected() {
      return actualSelected;
    },
    get open() {
      return actualOpen;
    },
    get active() {
      if (dropdown) {
        return dropdown.activeKey ?? (dropdown.isFocused(rootElement) || !dropdown.sourceTheme
          ? dropdownFocusKey : null);
      }
      return active;
    },
    get focusKey() { return dropdownFocusKey; },
    get forceRender() {
      return forceSubMenuRender;
    },
    get trigger() {
      return triggerSubMenuAction;
    },
    get openDelay() {
      return subMenuOpenDelay;
    },
    get closeDelay() {
      return subMenuCloseDelay;
    },
    get nativeElement() {
      return rootElement;
    },
    get getPopupContainer() {
      return popupContainer;
    },
    id,
    register,
    registerBranch,
    registerPopupDismissal,
    refreshSubmenuContainers,
    shouldNotifyItemEnter: (key, event) =>
      !popupContainer || popupItemHover.shouldNotify(key, event),
    hover,
    notifyPopupHover,
    keydown,
    activate: key => {
      active = key;
    },
    click,
    titleClick,
    setOpen,
    keyboard,
    focusItem
  });

  function keydown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLUListElement; }) {
    // Nested portals can share a container. Each event is handled once.
    if (destroyed || handledKeys.has(event)) {
      return;
    }
    handledKeys.add(event);
    const notify = onkeydown;
    const target = event.composedPath().find((node): node is Element =>
      node instanceof Element && node.hasAttribute('data-menu-id'));
    const match = [...elements].find(([, element]) => element === target
      || target && element.id === target.id);
    const key = match?.[0];
    if (key !== undefined || event.target === rootElement) {
      // Controls in the popup's custom content receive ordinary key events.
      const entry = key === undefined ? null : navigationEntry(key) ?? null;
      void keyboard(entry, event);
    }
    if (!destroyed) dropdown?.keydown(event, event.currentTarget);
    notify?.(event);
  }

  export function focus(options?: FocusOptions) {
    const entry = active === null ? undefined : navigationEntry(active);
    const target = entry && available(entry)
      ? entry
      : menuVisible(rootEntries, actualOpen, actualMode === 'inline').find(available);
    if (target) {
      const element = elements.get(target.key);
      const link = element?.querySelector<HTMLAnchorElement>('a[href]');
      active = target.key;
      (link ?? element)?.focus(options);
    }
  }

  export function findItem(params: { key: string; }) {
    return elements.get(params.key) ?? null;
  }
</script>

<style>
  [data-menu-responsive] > :global([data-menu-overflow-hidden]) {
    position: absolute !important;
    inset-inline-start: 0;
    height: 0 !important;
    overflow-y: hidden;
    visibility: hidden;
    pointer-events: none;
  }
  [data-ant-dropdown-menu] {
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    max-height: calc(100dvh - 16px);
    overflow: auto;
    overflow-wrap: anywhere;
  }
  :global([data-ant-dropdown-source-theme]) [data-ant-dropdown-menu] {
    box-sizing: content-box;
    width: auto;
    max-height: calc(100vh - var(--ant-control-height-lg) * 2.5);
  }
  :global([data-ant-dropdown-source-align]) > [data-ant-dropdown-menu] { overflow-wrap: break-word; }
  [data-ant-dropdown-empty] {
    padding: 8px 12px;
    color: var(--ant-color-text-description);
  }
</style>

{#snippet defaultIndicator()}<EllipsisIcon />{/snippet}
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}{#if motionCss}<ThemeScopeStyle css={motionCss} scope={`menu-motion:${rootPrefix}`} />{/if}<ul {...attributes} data-ant-menu-prefix={dropdown ? undefined : componentPrefix} data-ant-menu-root-prefix={dropdown ? undefined : rootPrefix} bind:this={rootElement} role="menu" tabindex={tabindex} data-menu-list="true" dir={config.direction}
  data-ant-dropdown-menu={dropdown ? true : undefined}
  data-ant-menu-icon-prefix={dropdown ? undefined : iconPrefix}
  data-ant-dropdown-prefix={dropdown?.prefixCls}
  data-ant-dropdown-root-prefix={dropdown ? rootPrefix : undefined}
  data-ant-dropdown-menu-prefix={dropdown ? componentPrefix : undefined}
  data-menu-responsive={responsive || undefined}
  aria-disabled={disabled || undefined} aria-orientation={actualMode === 'horizontal' ? 'horizontal' : 'vertical'}
  style={[componentTheme.style, semantics.styles.root].filter(Boolean).join(';') || undefined} class={[
      dropdown ? `${componentPrefix} ${componentPrefix}-root`
        : `${componentPrefix} ant-menu-css-var ${componentPrefix}-root`,
      dropdown?.sourceTheme && 'ant-dropdown-menu-css-var',
      !dropdown && componentTheme.className,
      !dropdown && componentTheme.className && 'ant-menu-source-theme',
      responsive && `${componentPrefix}-overflow`,
      `${componentPrefix}-${actualMode}`,
      `${componentPrefix}-${theme}`,
      collapsed && `${componentPrefix}-inline-collapsed`,
      config.direction === 'rtl' && `${componentPrefix}-rtl`,
      config.menu?.class,
      className,
      rootClassName,
      semantics.classes.root
    ]}
  onkeydown={keydown}>
  {#if dropdown && !model.roots.length}<li data-ant-dropdown-empty role="none"
    class={`${componentPrefix}-empty`}>{config.locale.emptyText}</li>
  {:else}<MenuList entries={model.roots} {theme} overflowCount={responsive ? visibleCount : undefined} />{/if}
  {#if responsive && model.roots.length}
    <MenuSubMenu entry={more.root} {theme} overflowItem overflowHidden={!showMore}
      accessibleTitle={indicatorLabel} />
  {/if}
</ul>
