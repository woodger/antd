<script lang="ts">
  // Connects the submenu trigger to its content and portal. Hover listeners belong to the current
  // container.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import type { MenuEntry } from './menu.engine';
  import { isMenuIconRenderer, menuSubMenu } from './menu.engine';
  import type { MenuExpandIconInfo, MenuTheme } from './menu.types';
  import { provideMenu, useMenu, type MenuContext } from './menu-context';
  import { getMenuPopupAlignment } from './menu-popup-align.engine';
  import { createMenuPopupPosition } from './menu-popup-align.dom';
  import {
    connectPopup, isPopupFocusWithin, watchPopupMouseLeave, type PopupConnection
  } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { getPopupEventPoint, type PopupPoint } from '../popup/popup-geometry.dom';
  import { getPopupPlacement, type PopupSourceAlign } from '../popup/popup-position.engine';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { findMenuPopupOwner, getMenuHoverRelatedTarget } from './menu-event.dom';
  import { withEventCurrentTarget } from '../event-target.dom';
  import { connectInlineStyle } from '../style/inline-style.dom';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import {
    getInlineStyleDeclarations, serializeInlineStyleLayers, type InlineStyleLayer
  } from '../style/inline-style.engine';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import type { TooltipPosition } from '../tooltip/tooltip.engine';
  import type { TooltipPlacement } from '../tooltip/tooltip.types';
  import { getMenuMotionStyle } from './menu-motion.dom';
  import { getMenuPopupMotion } from './menu-motion.engine';
  import { useMenuMotion } from './menu-motion.svelte';
  import type { MenuMotion } from './menu-motion.types';
  import MenuInlineSubMenu from './MenuInlineSubMenu.svelte';
  import MenuPopupContent from './MenuPopupContent.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { prefixedIconClass } from '../icon/icon-prefix.engine';
  import { leftIconPath, rightIconPath } from '../icon/outline-icon-paths';
  import RenderContent from '../RenderContent.svelte';
  import type { RenderEmptyContent } from '../types';

  let {
    entry,
    theme,
    inactive = false,
    overflowItem = false,
    overflowHidden = false,
    accessibleTitle
  }: {
    entry: MenuEntry;
    theme: MenuTheme;
    inactive?: boolean;
    overflowItem?: boolean;
    overflowHidden?: boolean;
    accessibleTitle?: string;
  } = $props();
  const context = useMenu();
  const config = useConfig();
  const dropdown = context.dropdown;
  const layer = useZIndex('popup');
  let overflowRest = $derived(entry.overflow === true);
  let popupPath = $derived(entry.path.map(context.id).join(' '));
  const popupDepth = $derived(entry.path.length);
  let item = $derived(menuSubMenu(entry));
  // Descendants inherit the branch overrides, including their copies in the More popup.
  const itemContext: MenuContext = Object.create(context, {
    itemIcon: { get: () => item.itemIcon ?? context.itemIcon },
    expandIcon: { get: () => item.expandIcon ?? context.expandIcon }
  });
  provideMenu(itemContext);

  let popupRender = $derived(item.popupRender || context.popupRender);
  let popupId = $derived(`${context.id(entry.key)}-popup`);
  let surfaceId = $derived(`${popupId}-content`);
  let controlledId = $derived(context.mode !== 'inline' && popupRender ? surfaceId : popupId);
  let actualTheme = $derived(item.theme ?? theme);
  let opened = $derived(!inactive && context.open.includes(entry.key));
  let popupOpen = $derived(opened && (!overflowRest || entry.children.length > 0));
  const ownerVisible = $derived(dropdown?.visible ?? true);
  let popupRequested = $derived(ownerVisible && context.mode !== 'inline' && popupOpen
    && !overflowHidden && !context.locked);
  let blocked = $derived(inactive || context.disabled || Boolean(item.disabled));
  let expandIcon = $derived(item.expandIcon === undefined ? context.expandIcon : item.expandIcon);
  let hasArrow = $derived(context.mode !== 'horizontal' || Boolean(entry.parent));
  let iconInfo = $derived<MenuExpandIconInfo>({
    ...item,
    eventKey: entry.key,
    isSubMenu: true,
    isOpen: opened,
    disabled: blocked
  });
  const dropdownStyle = $derived.by(() => {
    const style = dropdown?.themeStyle;
    const declarations = Array.from(getInlineStyleDeclarations([style]));
    const inherited = declarations.filter(entry => entry.property !== 'z-index');
    // The submenu inherits the Dropdown theme and computes its own layer.
    return inherited.length === declarations.length ? style
      : inherited.map(({ property, value, priority }) =>
        [property, value, priority === 'important' ? 'important' : ''] as const);
  });
  const popupBaseLayers = $derived([dropdownStyle, context.componentTheme.style]);
  let popupLayers = $derived([...popupBaseLayers, ...popupDeclarations()]);
  let popupStyle = $derived(serializeInlineStyleLayers(popupLayers));
  let popupProperties = $derived(new Set(Array.from(
    getInlineStyleDeclarations([popupStyle]),
    declaration => declaration.property
  )));
  let childrenActive = $state(false);
  let active = $derived(!blocked && (context.active === entry.key
    || context.mode !== 'inline' && (childrenActive
      || entry.children.some(child => contains(child, context.active)))));
  const nestedStyle = $derived(context.componentTheme.className
    ? `${context.componentTheme.inheritedStyle};color:inherit;`
      + `font:inherit` : undefined);
  let selected = $derived(
    context.selected.some(key => entry.children.some(child => contains(child, key)))
  );
  let row = $state<HTMLLIElement>();
  let title = $state<HTMLButtonElement>();
  let popup = $state<HTMLDivElement>();
  let positionConnection: PopupConnection | undefined;
  const firstPopupKey = Symbol();
  let firstPopupHost = $state<HTMLElement | ShadowRoot>();
  let inlinePopup: HTMLElement | undefined;
  let disclosureRevision = $state(0);
  let requestedAtResolution = false;
  let titlePoint = $state.raw<PopupPoint>();
  let client = $state(false);
  let shown = $state(false);
  let popupPlacement = $state<TooltipPlacement>();
  let alignedPoints = $state.raw<PopupSourceAlign>();
  // The nested list context can read the parent object when resolving its mode.
  const popupMode = $derived(context.mode);
  let lastPopupMode = $state<'horizontal' | 'vertical'>(untrack(() =>
    context.mode === 'horizontal' ? 'horizontal' : 'vertical'
  ));
  let lastPopupMotion = $state.raw<MenuMotion | undefined>();
  const effectivePopupMode = $derived(popupMode === 'inline' ? lastPopupMode : popupMode);
  const customMotion = $derived(popupMode === 'inline' ? lastPopupMotion : context.motion);
  const horizontalPopup = $derived(effectivePopupMode === 'horizontal' && !entry.parent);
  const rtl = $derived(context.direction === 'rtl');
  const portalAlignment = $derived(getMenuPopupAlignment(
    horizontalPopup,
    rtl,
    context.builtinPlacements,
    item.popupOffset
  ));
  const alignment = $derived(
    context.builtinPlacements !== undefined || item.popupOffset !== undefined
      ? portalAlignment : undefined
  );
  const placementClass = $derived.by(() => {
    if (alignment || alignedPoints) {
      // The map updates its class from the latest points even while coordinates await measurement.
      const points = alignedPoints ?? portalAlignment.align;
      const name = getPopupPlacement(portalAlignment.placements, points);
      return name === undefined ? undefined : `${context.prefixCls}-submenu-placement-${name}`;
    }

    if (!context.componentTheme.className) {
      return undefined;
    }

    const side = popupPlacement ?? (horizontalPopup ? 'bottom' : rtl ? 'left' : 'right');
    const name = side === 'left' ? `${rtl ? 'right' : 'left'}Top`
      : side === 'right' ? `${rtl ? 'left' : 'right'}Top` : `${side}Left`;

    return `${context.prefixCls}-submenu-placement-${name}`;
  });
  const titleId = $derived(inactive || context.exiting ? undefined : context.id(entry.key));
  let popupVisited = $state(untrack(() => popupRequested));
  let popupForced = $state(false);
  let containerUsed = $state(untrack(() => Boolean(context.getPopupContainer)));
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shadowTransfer: { host: Element; timeStamp: number; } | undefined;
  onMount(() => { client = true; });

  const motion = $derived(getMenuPopupMotion(
    `${context.rootPrefixCls}-${horizontalPopup ? 'slide-up' : 'zoom-big'}`,
    customMotion,
    preparePopup
  ));
  const allowForcePopup = $derived(!customMotion
    || !Object.hasOwn(customMotion, 'forceRender') || !!customMotion.forceRender);
  const forcePopup = $derived(context.forceRender && allowForcePopup);
  const popupMotion = useMenuMotion(() => context.nativeElement, () => popup, () => ({
    motion,
    enabled: context.motionEnabled,
    present: context.forceRender || popupForced || popupVisited || popupRequested,
    visible: popupRequested,
    inactive: inactive || overflowHidden,
    forced: context.forceRender || popupForced,
    settleWithoutAnimation: !customMotion
  }));
  const popupLeaving = $derived(popupMotion.state.phase === 'leave');
  const popupPresented = $derived(ownerVisible && (popupRequested || popupLeaving));
  const inlineCopy = $derived(popupMode === 'inline' && !popupLeaving);
  const popupRendered = $derived(!inactive
    && (popupVisited || popupRequested || forcePopup || popupForced && allowForcePopup)
    && (!inlineCopy || client && containerUsed));
  const transitionStyle = $derived(popupMotion.state.phase ? popupMotion.state.style
    : popupRequested || popupVisited ? getMenuMotionStyle(motion.eventProps?.style) : undefined);
  const paintLayers = $derived([...popupBaseLayers, ...popupDeclarations(transitionStyle)]);
  const portalMotion = $derived.by((): InlineStyleLayer => {
    const { phase, step } = popupMotion.state;
    if (!phase || step !== 'active' || customMotion) {
      return;
    }

    const direction = phase === 'leave' ? 'out' : 'in';
    if (!horizontalPopup) return [['animation-name', `ant-overlay-zoom-${direction}`]];

    return [
      ['animation-name', `ant-overlay-slide-y-${direction}`],
      ['--ant-overlay-motion-origin-x', '0px'],
      ['--ant-overlay-motion-origin-y', '0px']
    ];
  });

  $effect.pre(() => {
    if (popupMode !== 'inline') {
      lastPopupMode = popupMode;
      lastPopupMotion = context.motion;
    }
    if (popupRequested) popupVisited = true;
    // Hidden copies retain their state when the owner removes forceSubMenuRender.
    if (forcePopup && (popupMode !== 'inline' || context.getPopupContainer)) popupForced = true;
  });

  // Measures the popup in prepare while the transform still allows reading its full size.
  function preparePopup() {
    positionConnection?.forceAlign();
  }

  function resolveContainer(trigger?: HTMLElement) {
    return context.getPopupContainer!(trigger!);
  }
  const portal = createPopupContainer(() => ({
    open: ownerVisible && !inactive && (popupPresented || context.forceRender),
    rendered: popupRendered,
    reference: title,
    getPopupContainer: context.getPopupContainer ? resolveContainer : undefined,
    // #key пересоздаёт подменю при смене хоста, прежняя панель удаляется целиком.
    restoreOnDestroy: false,
    onContainerResolved: reconcilePopupCache,
    themeStyle: popupStyle
  }), () => {
    void entry;
    if (popupRendered) void context.open;
    if (popupRequested) {
      void context.active;
      void context.selected;
      void childrenActive;
      void disclosureRevision;
    }
  }, () => titlePoint);
  const popupPortalAttributes = portal.prepareAttributes();
  const popupContainer = $derived(portal.getTarget());
  const popupKey = $derived(popupContainer === firstPopupHost ? firstPopupKey : popupContainer);

  $effect.pre(() => {
    const getter = context.getPopupContainer;
    if (!getter || inactive) {
      portal.setInitialTarget();
    }
    // A regular Menu opens Trigger after RAF. forceRender allows the first value to be undefined.
    else if (ownerVisible && context.forceRender && !title && !getter.length) {
      portal.setInitialTarget(resolveContainer(undefined));
    }
  });

  /** Сбрасывает кеш закрытой панели, когда портал пересоздаёт содержимое в другом хосте. */
  function reconcilePopupCache(target: typeof popupContainer, previous: typeof popupContainer) {
    // Первая готовая цель принимает уже созданную оболочку, в том числе при гидратации.
    if (target && !previous && !firstPopupHost && !inlinePopup && !portal.hasInitialTarget()) {
      firstPopupHost = target;
    }

    const wasRequested = requestedAtResolution;
    requestedAtResolution = popupRequested;

    // Только что закрытая панель сохраняет текущий переход при переносе хоста.
    if (previous && target !== previous && !popupPresented && !forcePopup && !wasRequested) {
      popupVisited = false;
      popupForced = false;
    }
  }

  let popupPaint: {
    node: HTMLDivElement;
    project: (styles: InlineStyleLayer) => void;
  } | undefined;

  /** Keeps the string cascade and applies object property clears before positioning the popup. */
  function popupDeclarations(motionStyle?: string): InlineStyleLayer[] {
    const zIndex = layer.style;
    const branchStyle = item.popupStyle;
    const semanticStyle = context.semantics.styles.popup;
    if ((branchStyle != null && typeof branchStyle !== 'string')
      || (semanticStyle != null && typeof semanticStyle !== 'string')) {
      return [inlineStyleText(zIndex, motionStyle, branchStyle, semanticStyle)];
    }

    return [zIndex, motionStyle, branchStyle ?? undefined, semanticStyle ?? undefined];
  }

  function connectPopupStyle(node: HTMLDivElement) {
    const update = connectInlineStyle(node, true);
    let projection: InlineStyleLayer;
    const connection = { node, project };

    // Reconciles the owner layers when a projection temporarily replaces the authored insets.
    function paint() {
      const projectedMotion = portalMotion;
      update([...paintLayers, projection, projection ? projectedMotion : undefined]);
    }

    function project(styles: InlineStyleLayer) {
      if (projection || styles) {
        projection = styles;
        paint();
      }
    }

    popupPaint = connection;
    $effect(paint);
    return () => {
      if (popupPaint === connection) popupPaint = undefined;
    };
  }

  function positionPopup(
    surface: HTMLDivElement,
    position: TooltipPosition,
    projected?: InlineStyleLayer
  ) {
    if (popupPaint?.node === surface) popupPaint.project(projected);
    alignedPoints = position.sourceAlign;
    // Explicit coordinates in popupStyle and the semantic root override Trigger's calculations.
    const properties = untrack(() => new Set([
      ...popupProperties,
      ...Array.from(getInlineStyleDeclarations([transitionStyle]), entry => entry.property)
    ]));
    const hasInset = properties.has('inset');
    const left = `${position.left}px`;
    const top = `${position.top}px`;
    const arrowX = `${position.arrowX}px`;
    const arrowY = `${position.arrowY}px`;

    if (!projected && !hasInset && !properties.has('left') && surface.style.left !== left) {
      surface.style.left = left;
    }
    if (!projected && !hasInset && !properties.has('top') && surface.style.top !== top) {
      surface.style.top = top;
    }
    if (surface.style.getPropertyValue('--arrow-x') !== arrowX) {
      surface.style.setProperty('--arrow-x', arrowX);
    }
    if (surface.style.getPropertyValue('--arrow-y') !== arrowY) {
      surface.style.setProperty('--arrow-y', arrowY);
    }
  }

  function contains(node: MenuEntry, key: string | null): boolean {
    return key !== null && (node.key === key || node.children.some(child => contains(child, key)));
  }

  function containsPopupTarget(target: Node) {
    // The portal separates the surfaces in the DOM, so check the Menu instance path.
    const element = target instanceof Element ? target : target.parentElement;
    const owner = element?.closest('[data-menu-popup-path]');
    const path = owner?.getAttribute('data-menu-popup-path');
    return path?.split(' ').includes(context.id(entry.key)) ?? false;
  }

  function ownsPopupTarget(target: Node) {
    return containsPopupTarget(target) || Boolean(popup && isPopupFocusWithin(popup, target));
  }

  function ownsHoverTarget(target: Node) {
    return row?.contains(target) === true || ownsPopupTarget(target);
  }

  function dismissOutside(target: Node) {
    const surface = popup;
    const anchor = title;
    if (!surface || !anchor || !shown || !popupRequested || blocked || surface.inert
      || anchor.closest('[inert]')) {
      return;
    }

    const popupRoot = surface.getRootNode();
    const anchorRoot = anchor.getRootNode();
    if (anchor.contains(target) || ownsPopupTarget(target)
      || popupRoot instanceof ShadowRoot && popupRoot.host === target
      || anchorRoot instanceof ShadowRoot && anchorRoot.host === target) {
      return;
    }

    cancel();
    context.setOpen(entry, false);
  }

  // The branch has one boundary for all its surfaces, including those with different DOM parents.
  function notifyBranchHover(event: MouseEvent, entering: boolean, surface?: HTMLElement) {
    if ((!item.onMouseEnter && !item.onMouseLeave) || !row || inactive || context.locked
      || row.closest('[inert]') || surface && row.contains(surface)) {
      return;
    }

    if (entering && shadowTransfer?.host === event.relatedTarget
      && shadowTransfer.timeStamp === event.timeStamp) {
      return;
    }
    shadowTransfer = undefined;

    const related = getMenuHoverRelatedTarget(event, entering);
    if (related && ownsHoverTarget(related)) {
      const root = surface?.getRootNode();
      if (!entering && root instanceof ShadowRoot) {
        // For the mouseenter from the same movement, relatedTarget is the previous surface's host.
        shadowTransfer = { host: root.host, timeStamp: event.timeStamp };
      }
      return;
    }

    const handler = entering ? item.onMouseEnter : item.onMouseLeave;
    if (handler) {
      withEventCurrentTarget(event, row, domEvent => handler({ key: entry.key, domEvent }));
      context.refreshSubmenuContainers();
    }
  }

  function handleBranchEnter(event: MouseEvent) {
    if (!blocked) context.activate(entry.key);
    notifyBranchHover(event, true);
  }

  function handleBranchLeave(event: MouseEvent) {
    if (context.active === entry.key) context.activate(null);
    notifyBranchHover(event, false);
  }

  /** Uses physical hover for disclosure and leaves compatibility mouse events to public callbacks. */
  function pointerHover(event: PointerEvent, entering: boolean) {
    if (event.pointerType === 'touch' || event.currentTarget === popup && !popupRequested) {
      return;
    }

    const related = entering ? null : getMenuHoverRelatedTarget(event, false);
    context.hover(entry, entering, related);
  }

  function titleHover(event: MouseEvent, entering: boolean) {
    if (blocked || context.locked || title?.closest('[inert]')) return;

    if (entering && context.mode !== 'inline' && context.trigger === 'hover') {
      titlePoint = getPopupEventPoint(event);
    }
    const handler = entering ? item.onTitleMouseEnter : item.onTitleMouseLeave;
    if (handler) {
      handler({ key: entry.key, domEvent: event });
      context.refreshSubmenuContainers();
    }
  }

  function handleTitleClick(event: MouseEvent) {
    if (context.locked) return;

    cancel();
    context.titleClick(entry, event);
  }

  /** Requests the toggle before the tap delivers its native title click. */
  function handleTitleTouch(event: TouchEvent) {
    if (context.mode === 'inline' || context.trigger !== 'hover' || blocked || context.locked
      || !ownerVisible || event.defaultPrevented || title?.closest('[inert]')) {
      return;
    }

    cancel();
    context.setOpen(entry, !opened);
  }

  function popupHover(event: MouseEvent, entering: boolean) {
    if (popup && !popup.inert && !popup.hidden) {
      context.notifyPopupHover(entry, event, entering, popup);
    }
  }

  /** The nearest Menu surface forwards a nested portal's departure to its logical ancestors. */
  function ownedPortalLeave(event: MouseEvent, origin: Node) {
    const surface = popup;
    if (!surface || row?.contains(origin) || surface.contains(origin)
      || findMenuPopupOwner(origin, containsPopupTarget) !== surface) {
      return;
    }

    const related = getMenuHoverRelatedTarget(event, false);
    if (related && ownsHoverTarget(related)) return;

    const source = origin instanceof HTMLElement ? origin : origin.parentElement;
    context.hover(entry, false, related);
    context.notifyPopupHover(entry, event, false, source ?? surface);
  }

  function connectEvents(element: HTMLElement) {
    if (untrack(() => !context.getPopupContainer || !ownerVisible)) inlinePopup = element;
    const disconnectOwner = dropdown?.registerPopup(element) ?? context.registerPopup?.(element);
    const keyboard = on(element, 'keydown', event => {
      const root = context.nativeElement;
      if (!root || root.contains(element) || element.inert) {
        return;
      }

      // The portal preserves the root callback's currentTarget and the original event target. Enter
      // can close the popup before that event bubbles to this surface.
      withEventCurrentTarget(event, root, context.keydown);
    });
    // Svelte calls delegated child handlers inside the ShadowRoot first and preserves domEvent.target.
    const click = on(element, 'click', () => {});
    return () => {
      if (inlinePopup === element) inlinePopup = undefined;
      disconnectOwner?.();
      keyboard();
      click();
    };
  }

  $effect(() => {
    if (context.getPopupContainer) containerUsed = true;
  });
  $effect(() => inactive || overflowHidden || context.locked
    ? undefined : context.registerBranch(entry.key, {
      schedule: hover,
      notify: notifyBranchHover,
      // Повторный запрос тоже обновляет хост, даже если контролируемые openKeys те же.
      refreshContainer,
      refreshAfterOwnerUpdate: () => {
        if (ownerVisible && popupRendered) portal.refreshAfterOwnerUpdate();
      }
    }));
  $effect(() => {
    if (popupRendered && !inlineCopy && !overflowHidden && !context.locked) {
      return context.registerPopupDismissal(popupDepth, dismissOutside);
    }
  });
  $effect(() => {
    if (!popupPresented || !popup || !title) {
      return;
    }

    const horizontal = horizontalPopup;
    const anchor = title;
    const surface = popup;
    const getPosition = createMenuPopupPosition(anchor, () => alignment);
    // The first measurement is synchronous. Settings can change without reconnecting the popup.
    const connection = untrack(() => connectPopup(surface, anchor, {
      get placement() {
        return horizontal ? 'bottom' : rtl ? 'left' : 'right';
      },
      get align() {
        if (horizontal) {
          return rtl ? 'right' : 'left';
        }
        return 'top';
      },
      autoAdjustOverflow: true,
      get maxWidth() {
        return untrack(() => popupProperties.has('max-width')) ? false : '100vw';
      },
      get matchAnchorWidth() {
        return horizontal && !untrack(() => popupProperties.has('min-width'));
      },
      gap: () => untrack(() => context.componentTheme.className ? 0 : undefined),
      // Upstream Menu keeps a controlled popup open even when itemHeight=0.
      allowZeroSize: () => untrack(() => Boolean(context.componentTheme.className)),
      pauseAlignment: () => popupLeaving
        || popupMotion.state.step === 'start' || popupMotion.state.step === 'active',
      get interactive() { return popupRequested; },
      preserveFocus: false,
      dismissOnOutside: false,
      getPosition,
      portalAlignment: {
        // A consumer-defined motion can animate its own transform on the live surface.
        getTarget: () => customMotion?.motionName && context.motionEnabled
          ? undefined : portal.getTarget(),
        getAuthoredStyle: () => serializeInlineStyleLayers(paintLayers),
        getAlignment: () => context.componentTheme.className ? portalAlignment : alignment
      },
      applyPosition: (position, projected) => positionPopup(surface, position, projected),
      onPlacement: next => {
        if (!alignment) popupPlacement = next;
      },
      onVisibilityChange: next => {
        shown = next;
      },
      onDismiss: () => {
        cancel();
        context.setOpen(entry, false);
        context.focusItem(entry.key);
      }
    }));
    positionConnection = connection;
    return () => {
      if (positionConnection === connection) positionConnection = undefined;
      connection();
    };
  });
  $effect(() => {
    const surface = popup;
    if (!surface || !popupRequested || !shown) return;

    const root = portal.getTarget()?.getRootNode() ?? surface.getRootNode();
    return watchPopupMouseLeave(surface, root, ownsHoverTarget, ownedPortalLeave, {
      ignoreTouch: true
    });
  });
  $effect(() => {
    if (context.parentPopupShown) {
      // Панель, измеренная до открытия родителя, должна стать доступной до восстановления фокуса.
      untrack(() => {
        if (!shown) positionConnection?.align();
      });
    }
  });
  $effect(() => {
    if (!ownerVisible || blocked || context.locked || context.mode === 'inline'
      || context.trigger !== 'hover')
      cancel();
  });

  function cancel() {
    if (timer !== undefined)
      clearTimeout(timer);
    timer = undefined;
  }

  function refreshContainer() {
    disclosureRevision += 1;
  }

  function hover(next: boolean, related: Node | null) {
    if (!next && related && ownsHoverTarget(related)) {
      return;
    }

    childrenActive = next;
    cancel();
    if (!ownerVisible || blocked || context.locked || context.mode === 'inline'
      || context.trigger !== 'hover') {
      return;
    }

    timer = setTimeout(() => {
      timer = undefined;
      if (opened === next) {
        refreshContainer();
      }
      else {
        context.setOpen(entry, next);
      }
    }, Math.max(0, next ? context.openDelay : context.closeDelay) * 1000);
  }
  onDestroy(cancel);
</script>

<style>
  [data-ant-menu-submenu-title] {
    display: block;
    width: 100%;
    padding-block: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: inherit;
  }
  [data-ant-menu-submenu-title]:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: -2px;
  }
  .menu-popup {
    position: var(--ant-overlay-position, fixed);
    margin: 0;
    border: 0;
    overflow: visible;
    background: transparent;
  }
  .menu-popup[data-ant-dropdown-prefix] { z-index: var(--ant-dropdown-z-index-popup, 1050); }
  /* The vendor display rule for horizontal menus must keep a forceSubMenuRender popup hidden. */
  .menu-popup[hidden] { display: none; }
  .menu-popup:global(.ant-menu-source-theme) { border-radius: var(--ant-border-radius-lg); }
  [data-ant-dropdown-branch] { position: relative; }
  [data-ant-dropdown-branch] > [data-ant-menu-submenu-title] { padding-inline-end: calc(var(--ant-control-padding-horizontal) + var(--ant-font-size-sm)); }
  .dropdown-arrow {
    position: absolute;
    inset-inline-end: var(--ant-padding-xs);
    display: inline-flex;
    color: var(--ant-color-icon);
    font-size: var(--ant-font-size-icon);
  }
  [data-ant-dropdown-branch] > [data-ant-menu-submenu-title]:disabled .dropdown-arrow {
    color: var(--ant-color-text-disabled);
  }

  @media (prefers-reduced-motion: reduce) {
    [data-ant-dropdown-branch][data-ant-dropdown-menu-prefix] > [data-ant-menu-submenu-title] {
      animation: none;
      transition: none;
    }
  }
</style>

{#snippet expandContent(content: RenderEmptyContent)}
  {#if dropdown}<span aria-hidden="true"><RenderContent value={content} /></span>
  {:else}<RenderContent value={content} />{/if}
{/snippet}

<li bind:this={row} data-ant-menu-prefix={dropdown ? undefined : context.prefixCls}
  data-ant-menu-root-prefix={dropdown ? undefined : context.rootPrefixCls}
  data-ant-menu-icon-prefix={dropdown ? undefined : context.iconPrefixCls}
  data-ant-dropdown-branch={dropdown ? true : undefined}
  data-ant-dropdown-prefix={dropdown?.prefixCls}
  data-ant-dropdown-root-prefix={dropdown ? context.rootPrefixCls : undefined}
  data-ant-dropdown-menu-prefix={dropdown ? context.prefixCls : undefined}
  role={overflowHidden ? undefined : 'none'} class={[
    overflowItem && `${context.prefixCls}-overflow-item`,
    overflowRest && `${context.prefixCls}-overflow-item-rest`,
    `${context.prefixCls}-submenu`,
    `${context.prefixCls}-submenu-${context.mode}`,
    opened && `${context.prefixCls}-submenu-open`,
    selected && `${context.prefixCls}-submenu-selected`,
    blocked && `${context.prefixCls}-submenu-disabled`,
    active && `${context.prefixCls}-submenu-active`,
    item.class
  ]}
  data-menu-overflow-item={overflowItem || undefined}
  data-menu-overflow-rest={overflowRest || undefined}
  data-menu-overflow-hidden={overflowHidden || undefined}
  inert={overflowHidden || undefined} aria-hidden={overflowHidden || undefined}
  style={inlineStyleText(item.style) || undefined}
  onpointerenter={event => pointerHover(event, true)}
  onpointerleave={event => pointerHover(event, false)}
  onmouseenter={handleBranchEnter} onmouseleave={handleBranchLeave}>
  <button data-ant-menu-submenu-title type="button" disabled={blocked} bind:this={title}
    {@attach node => inactive || overflowHidden || context.locked
      ? undefined : context.register(entry.key, node)}
    id={titleId} data-menu-id={titleId} data-dropdown-key={dropdown ? entry.key : undefined}
    class={`${context.prefixCls}-submenu-title`} role="menuitem"
    tabindex={blocked ? undefined : dropdown && context.focusKey === entry.key ? 0 : -1}
    aria-disabled={blocked || undefined}
    aria-haspopup="menu" aria-expanded={opened} aria-controls={controlledId}
    title={item.title
        ?? (context.collapsed && typeof item.label === 'string'
          ? item.label
          : undefined)}
    aria-label={accessibleTitle ?? (context.collapsed && !entry.parent
        ? (item.title ?? (typeof item.label === 'string' ? item.label : undefined))
        : undefined)}
    style={[
        !dropdown && context.componentTheme.className && (context.mode === 'horizontal' && !entry.parent
          ? 'width:auto;'
            + 'padding-inline:0'
          : 'width:stretch;'
            + 'min-width:var(--ant-menu-item-width);'
            + 'max-width:var(--ant-menu-item-width)'),
        context.mode === 'inline' && `padding-${context.direction === 'rtl'
          ? 'right' : 'left'}:${entry.level * context.inlineIndent}px`
      ].filter(Boolean).join(';') || undefined}
    ontouchstart={handleTitleTouch} onclick={handleTitleClick} onkeydown={event => {
      if (event.key === ' ')
        event.preventDefault();
    }}
    onmouseenter={event => titleHover(event, true)}
    onmouseleave={event => titleHover(event, false)}
    onfocus={() => {
        if (!blocked)
          context.activate(entry.key);
      }}>
    {#if typeof item.icon === 'function'}<span class={[`${context.prefixCls}-item-icon`, context.semantics.classes.itemIcon]}
      style={context.semantics.styles.itemIcon}>{@render item.icon()}</span>{#if !context.componentTheme.className}{' '}{/if}
    {:else if item.icon && typeof item.icon !== 'boolean'}
      {#if dropdown}<span aria-hidden="true"><RenderContent value={item.icon} /></span>
      {:else}<RenderContent value={item.icon} />{/if}
    {/if}{#if context.collapsed && !entry.parent && !item.icon && typeof item.label === 'string'}
      <span class={`${context.prefixCls}-inline-collapsed-noicon`}>{item.label.charAt(0)}</span>
    {:else}<span data-ant-dropdown-title={dropdown ? true : undefined}
      class={`${context.prefixCls}-title-content`}><RenderContent value={item.label} /></span>{/if}{#if hasArrow}
      {#if typeof expandIcon === 'function'}<span class={`${context.prefixCls}-submenu-expand-icon`}
        aria-hidden="true">{@render expandIcon(iconInfo)}</span>
      {:else if isMenuIconRenderer(expandIcon)}
        {@render expandContent(expandIcon.render(iconInfo))}
      {:else if expandIcon && typeof expandIcon !== 'boolean'}
        {@render expandContent(expandIcon)}
      {:else if expandIcon !== false && expandIcon !== null}
        {#if dropdown}
          {@const name = rtl ? 'left' : 'right'}
          <span class={[`${context.prefixCls}-submenu-expand-icon`,
              `${context.prefixCls}-submenu-arrow`, 'dropdown-arrow']} aria-hidden="true">
            <span class={[prefixedIconClass(config.iconPrefixCls, name),
                `${context.prefixCls}-submenu-arrow-icon`]}>
              <svg viewBox="64 64 896 896" data-icon={name} width="1em" height="1em"
                fill="currentColor" focusable="false"><path d={rtl ? leftIconPath : rightIconPath} /></svg>
            </span>
          </span>
        {:else}<i class={`${context.prefixCls}-submenu-arrow`} aria-hidden="true"></i>{/if}
      {/if}
    {/if}
  </button>
  {#if !inactive && !overflowHidden}
    <MenuInlineSubMenu {entry} {theme} id={popupId} style={nestedStyle} open={opened} />
  {/if}
  {#if popupRendered}
    {#key popupKey}
      <div data-ant-menu-prefix={dropdown ? undefined : context.prefixCls}
        data-ant-menu-root-prefix={dropdown ? undefined : context.rootPrefixCls}
        data-ant-menu-icon-prefix={dropdown ? undefined : context.iconPrefixCls}
        data-ant-dropdown-prefix={dropdown?.prefixCls}
        data-ant-dropdown-root-prefix={dropdown ? context.rootPrefixCls : undefined}
        data-ant-dropdown-menu-prefix={dropdown ? context.prefixCls : undefined}
        data-ant-dropdown-source-theme={dropdown?.sourceTheme || undefined}
        data-menu-popup-path={popupPath} id={popupRender && !context.exiting ? surfaceId : undefined}
        data-ant-menu-motion={context.rootPrefixCls}
        {...popupPortalAttributes} bind:this={popup} role="presentation" popover="manual"
        onclick={handlePopupClick}
        hidden={!popupPresented || !shown}
        inert={popupLeaving || context.locked || undefined}
        aria-hidden={popupLeaving || context.locked || undefined}
        class={[
            `menu-popup ${context.prefixCls} ${dropdown ? 'ant-dropdown-css-var' : 'ant-menu-css-var'} ${context.prefixCls}-submenu ${context.prefixCls}-submenu-popup`,
            !dropdown && context.componentTheme.className,
            !dropdown && context.componentTheme.className && 'ant-menu-source-theme',
            placementClass,
            `${context.prefixCls}-${actualTheme}`,
            context.direction === 'rtl' && `${context.prefixCls}-rtl`,
            item.popupClassName,
            context.semantics.classes.popup,
            context.rootClassName,
            context.semantics.classes.root,
            !popupPresented && popupVisited && `${context.prefixCls}-submenu-hidden`,
            !popupMotion.state.phase && (popupRequested || !popupVisited)
              && motion.eventProps?.className,
            popupMotion.state.className
          ]}
        style={untrack(() => popupStyle)}
        onpointerenter={event => pointerHover(event, true)}
        onpointerleave={event => pointerHover(event, false)}
        onmouseenter={event => popupHover(event, true)}
        onmouseleave={event => popupHover(event, false)}
        onanimationend={popupMotion.end} ontransitionend={popupMotion.end}
        {@attach portal}
        {@attach connectPopupStyle}
        {@attach connectEvents}>
        <MenuPopupContent {entry} {theme} {popupRender} {shown} isInlineCopy={inlineCopy}
          mode={inlineCopy ? 'inline' : effectivePopupMode} leaving={popupLeaving}
          id={popupLeaving && popupMode === 'inline' ? undefined
            : inlineCopy && popupRender ? `${surfaceId}-list` : popupId}
          style={nestedStyle} />
      </div>
    {/key}
  {/if}
</li>
