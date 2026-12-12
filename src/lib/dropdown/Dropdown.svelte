<script lang="ts">
  import '../style/base.css';
  import './dropdown.css';
  // Owns the panel, its positioning, and its focus from first open through the end of the animation.
  import NoCompactStyle from '../space/NoCompactStyle.svelte';
  import DropdownMenu from './DropdownMenu.svelte';
  import DropdownPopupContent from './DropdownPopupContent.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getDropdownMotionCss, getDropdownPrefixCss, getDropdownTriggerIconCss }
    from './dropdown-prefix.engine';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { useConfig } from '../config-provider/config-context';
  import { useForm } from '../form/form-context';
  import {
    connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin, watchPopupMouseLeave,
    type PopupConnection
  } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import PopupMask from '../popup/PopupMask.svelte';
  import { usePopupClick } from '../popup/popup-click.model.svelte';
  import { usePopupTriggerEvents } from '../popup/popup-trigger-events.model.svelte';
  import { usePopupContentCache } from '../popup/popup-content.model.svelte';
  import { usePopupAlignmentClass } from '../popup/popup-alignment-class.model.svelte';
  import { getPopupArrowStyle, getPopupPlacement, getPopupPlacements }
    from '../popup/popup-position.engine';
  import { createDropdownPosition, dropdownFitVariables } from './dropdown-position.dom';
  import { createPopupPortalFit } from '../popup/popup-portal-fit.dom';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { connectPopoverTrigger, focusPopover } from '../popover/popover.dom';
  import { connectTooltipOpenClass } from '../tooltip/tooltip.dom';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { connectInlineStyle } from '../style/inline-style.dom';
  import { serializeInlineStyleLayers, type InlineStyleLayer } from '../style/inline-style.engine';
  import { getInlineZIndex, provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { getTooltipDelay, type TooltipPosition } from '../tooltip/tooltip.engine';
  import {
    captureDropdownMenu, dropdownSemantics, getDropdownActions, getDropdownMatch, getDropdownMotionName,
    getDropdownSlideDirection, isDropdownMenuKey, resolveDropdownMotionName
  } from './dropdown.engine';
  import type { DropdownMenuContext, DropdownMenuView } from './dropdown-menu-context';
  import { useMenuMotion } from '../menu/menu-motion.svelte';
  import type { DropdownOpenChangeInfo, DropdownProps } from './dropdown.types';

  let {
    open = $bindable<boolean | undefined>(),
    open: providedOpen,
    ref = $bindable<Element | undefined>(),
    ...dropdownProps
  }: DropdownProps = $props();
  let {
    prefixCls: customizePrefixCls,
    children,
    menu,
    rootClassName,
    openClassName,
    popupRender,
    forceRender,
    fresh,
    mask,
    maskClosable,
    maskMotion,
    destroyOnHidden,
    defaultOpen = false,
    onOpenChange,
    afterOpenChange,
    onOverlayClick,
    trigger = ['hover'],
    showAction,
    hideAction,
    focusDelay,
    blurDelay,
    autoFocus = false,
    disabled,
    placement,
    align,
    onPopupAlign,
    getPopupClassNameFromAlign,
    arrow = false,
    autoAdjustOverflow = true,
    mouseEnterDelay = 0.15,
    mouseLeaveDelay = 0.1,
    getPopupContainer,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    class: className = '',
    style
  } = $derived(dropdownProps);

  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('dropdown', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const menuPrefix = $derived(menu?.prefixCls || `${componentPrefix}-menu`);
  const iconPrefix = $derived(config.iconPrefixCls);
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(
    runtimeStyles && getDropdownPrefixCss(componentPrefix, rootPrefix, menuPrefix)
  );
  const triggerIconCss = $derived(
    runtimeStyles && getDropdownTriggerIconCss(componentPrefix, rootPrefix, iconPrefix)
  );
  const requestedPlacement = $derived(
    placement ?? (config.direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
  );
  const componentTheme = useComponentTheme('Dropdown');
  const semantics = $derived.by(() => {
    const props = { ...dropdownProps, open: providedOpen };
    const providerProps = { ...props, mouseEnterDelay, mouseLeaveDelay, autoAdjustOverflow };
    return dropdownSemantics(config.dropdown, props, providerProps);
  });
  const designTokens = useDesignTokenContext();
  const localZIndex = $derived(getInlineZIndex(semantics.rootStyle));
  const layer = useZIndex('popup', () => localZIndex);
  // Upstream Dropdown retains the parent's context when zIndex is zero or unset.
  provideZIndex(() => layer.zIndex ? layer.contextZIndex : layer.parentZIndex);
  const form = useForm();
  const generatedId = $props.id();
  const menuId = $derived(menu?.id ?? `ant-dropdown-${generatedId}-menu`);
  const popupId = $derived(`${menuId}-popup`);
  const triggerId = `ant-dropdown-${generatedId}-trigger`;
  const initialDefault = untrack(() => defaultOpen);
  let internalOpen = $state(initialDefault);
  let previousOwnerOpen = untrack(() => providedOpen);
  // Writing to the bindable prop notifies its binding. The owner controls an ordinary open prop.
  let isOpen = $derived(providedOpen === undefined ? internalOpen : providedOpen ?? initialDefault);
  let host = $state<HTMLSpanElement>();
  let anchor = $state<Element>();
  const triggerEvents = usePopupTriggerEvents(() => host, () => dropdownProps, true, true);
  const handleTriggerClick = triggerEvents.forward(handleClick);
  const handleTriggerTouch = triggerEvents.forward(handleTouchStart);
  const handleTriggerFocusIn = triggerEvents.forward(handleTriggerFocus);
  const handleTriggerFocusOut = triggerEvents.forward(handleTriggerBlur);
  let positionAnchor = $state<Element>();
  let popup = $state<HTMLDivElement>();
  let list = $state<HTMLUListElement>();
  const registeredMenus = new Set<DropdownMenuView>();
  let menuViews = $state.raw<DropdownMenuView[]>([]);
  let focusedMenu = $state<HTMLUListElement>();
  const menuView = $derived(menuViews.find(view => view.element === (focusedMenu ?? list))
    ?? menuViews[0]);
  let shown = $state(false);
  let actualSide = $state<'top' | 'bottom'>('bottom');
  let alignedPlacement = $state<string>();
  let arrowStyle = $state<string>();
  let pointer = $state.raw<{ x: number; y: number; }>();
  let pending: ReturnType<typeof setTimeout> | undefined;
  let focusPending: 'first' | 'last' | null = null;
  let hovered = false;
  let touched = false;
  let returningFromPortal = false;
  const hoveredSurfaces = new Set<HTMLElement>();
  const nestedPopups = new Set<HTMLElement>();
  let menuFocused = $state(false);
  let clicked = false;
  let dismissed = false;
  let dismissedFocusTarget: Node | undefined;
  let closing = false;
  let leavingByTab = false;
  let repairFocus = false;
  let resumeFocus = false;
  let search = { text: '', time: 0 };
  let active = true;
  const menuCommand = $derived({ keepOpen: Boolean(menu?.selectable && menu.multiple), onOpenChange });
  let visibilityHostRevision = $state(0);
  let popupVisibilityRequest: boolean | undefined;
  let triggerVisibilityRequest = false;
  let pendingContentHostCheck = false;
  const menuClicks = new WeakMap<Event, 'menu' | 'keyboard'>();
  let committedMenuCommand = untrack(() => menuCommand);
  let mounted = $state(false);
  let visited = $state(false);
  let reducedMotion = $state(false);
  let previousVisibility = false;
  let pendingVisibilityChange = $state.raw<{ open: boolean }>();
  let popupConnection: PopupConnection | undefined;
  let resolvedDisabled = $derived(disabled ?? form?.disabled ?? config.componentDisabled);
  let visible = $derived(!resolvedDisabled && isOpen);
  const expanded = $derived(visible && shown);
  const contextMenuTrigger = $derived(typeof trigger === 'string'
    ? trigger === 'contextMenu' : trigger.includes('contextMenu'));
  const actionOverrides = $derived(showAction !== undefined || hideAction !== undefined);
  const actions = $derived(getDropdownActions(trigger, showAction, hideAction));
  const clickToHide = $derived(actions.hide.has('click') || actions.hide.has('contextMenu'));
  const dismissOnOutsidePress = $derived(clickToHide || actions.hide.has('touch'));
  // The delegated options treat an explicitly supplied undefined as false.
  const alignPoint = $derived('alignPoint' in dropdownProps
    ? Boolean(dropdownProps.alignPoint) : contextMenuTrigger);
  const matchTriggerWidth = $derived('minOverlayWidthMatchTrigger' in dropdownProps
    ? Boolean(dropdownProps.minOverlayWidthMatchTrigger) : !alignPoint);
  const dismissOnPointScroll = $derived(alignPoint && clickToHide);
  const nativeShell = $derived(Boolean(menu?.items) && !popupRender
    && destroyOnHidden === undefined && forceRender === undefined);
  const retain = $derived(Boolean(forceRender || visited && !destroyOnHidden));
  const renderRequested = $derived(visible || retain);
  const customMotionName = $derived(resolveDropdownMotionName(componentPrefix, dropdownProps));
  const motionName = $derived(customMotionName ?? getDropdownMotionName(rootPrefix, requestedPlacement));
  const motionCss = $derived(runtimeStyles && getDropdownMotionCss(componentPrefix, rootPrefix));
  const popupMotion = useMenuMotion(() => host, () => popup, () => ({
    motion: {
      motionName,
      onAppearPrepare: preparePopup,
      onEnterPrepare: preparePopup
    },
    present: mounted && renderRequested,
    visible: mounted && visible,
    enabled: mounted && designTokens.state.token.motion !== false && !reducedMotion,
    inactive: !mounted || resolvedDisabled,
    forced: Boolean(forceRender),
    settleWithoutAnimation: true
  }));
  const leaving = $derived(popupMotion.state.phase === 'leave');
  const presented = $derived(visible || leaving);
  const notifyingClose = $derived(afterOpenChange !== undefined
    && pendingVisibilityChange?.open === false);
  const rendered = $derived(nativeShell || mounted && (renderRequested || leaving || notifyingClose));
  const refreshContent = $derived(visible || fresh === true);
  const readContent = usePopupContentCache(
    () => ({
      renderer: popupRender,
      menu: menu?.items ? menu : undefined,
      semantics,
      menuId,
      label: ariaLabel,
      labelReference: ariaLabelledby
    }),
    () => rendered,
    () => refreshContent,
    value => ({ ...value, menu: value.menu && captureDropdownMenu(value.menu) })
  );
  const content = $derived(readContent());
  const customContent = $derived(Boolean(content.renderer) || !content.menu);
  const popupStyleLayers = $derived([
    componentTheme.style,
    popupMotion.state.style,
    localZIndex === undefined ? layer.style : undefined,
    semantics.rootStyle
  ]);
  const popupStyle = $derived(serializeInlineStyleLayers(popupStyleLayers));
  const portal = createPopupContainer(() => ({
    open: mounted && (presented || Boolean(forceRender)),
    rendered,
    reference: anchor?.isConnected ? anchor : host?.firstElementChild ?? host,
    getPopupContainer: getPopupContainer || config.getPopupContainer,
    themeStyle: popupStyle,
    preserveVariables: ['--ant-dropdown-anchor-width', ...dropdownFitVariables]
  }), () => {
    void visibilityHostRevision;
    Object.values(dropdownProps);
  }, () => pointer);
  const popupPortalAttributes = portal.prepareAttributes();
  const legacySide = $derived(requestedPlacement.startsWith('top') ? 'top' : 'bottom');
  const legacyAlignment = $derived(
    requestedPlacement.endsWith('Left')
      ? 'left' as const
      : requestedPlacement.endsWith('Right') ? 'right' as const : undefined
  );
  const sourcePlacements = $derived.by(() => {
    const token = designTokens.state.token;
    const pointAtCenter = typeof arrow === 'object' && arrow.pointAtCenter === true;
    return getPopupPlacements(
      pointAtCenter,
      arrow ? token.sizePopupArrow : 0,
      token.marginXXS,
      token.borderRadius,
      autoAdjustOverflow
    );
  });
  const builtinPlacements = $derived.by(() => {
    const lateral = requestedPlacement.startsWith('left') || requestedPlacement.startsWith('right');
    if (!alignPoint && !lateral && !align && !onPopupAlign && !getPopupClassNameFromAlign
      && typeof arrow !== 'object' && typeof autoAdjustOverflow !== 'object') {
      return undefined;
    }

    return sourcePlacements;
  });
  let portalAligned = $state(false);
  const sourceAligned = $derived(Boolean(builtinPlacements) || portalAligned);
  const legacySuffix = $derived(legacyAlignment === 'left' ? 'Left'
    : legacyAlignment === 'right' ? 'Right' : '');
  const alignmentClass = usePopupAlignmentClass(
    () => getPopupClassNameFromAlign, () => sourcePlacements[requestedPlacement]
  );
  const actualPlacement = $derived.by(() => {
    if (getPopupClassNameFromAlign) {
      return getPopupPlacement(sourcePlacements, alignmentClass.alignment, alignPoint);
    }
    if (!shown) return requestedPlacement;

    return sourceAligned ? alignedPlacement : `${actualSide}${legacySuffix}`;
  });
  const portalMotion = $derived.by((): InlineStyleLayer => {
    const { phase, step } = popupMotion.state;
    if (!phase || step !== 'active' || customMotionName !== undefined) return;

    const requested = getDropdownSlideDirection(requestedPlacement);
    const actual = actualPlacement ? getDropdownSlideDirection(actualPlacement) : requested;
    const horizontal = isHorizontalSlide(requested);
    // Source reverses the slide when a placement flips along its selected axis.
    const motion = horizontal === isHorizontalSlide(actual) ? actual : requested;
    const direction = phase === 'leave' ? 'out' : 'in';
    return [
      ['animation-name', `ant-overlay-slide-${horizontal ? 'x' : 'y'}-${direction}`],
      ['--ant-overlay-motion-origin-x', motion === 'right' || motion === 'down'
        ? '100%' : '0px'],
      ['--ant-overlay-motion-origin-y', motion === 'down' ? '100%' : '0px']
    ];
  });

  function isHorizontalSlide(motion: ReturnType<typeof getDropdownSlideDirection>) {
    return motion === 'left' || motion === 'right';
  }

  onMount(() => { mounted = true; });

  $effect.pre(() => { committedMenuCommand = menuCommand; });

  $effect.pre(() => {
    const open = mounted && visible;
    if (open === previousVisibility) {
      return;
    }

    previousVisibility = open;
    pendingVisibilityChange = { open };
  });

  $effect.pre(() => {
    // A forceRender panel prepared before its first open has not yet been retained.
    if (mounted && visible) visited = true;
    else if (!rendered) visited = false;
  });

  $effect(() => {
    const change = pendingVisibilityChange;
    if (!change || popupMotion.state.phase || shown !== change.open) {
      return;
    }

    let current = true;
    // Let the browser close the top-layer panel before the callback inspects the retained DOM.
    void tick().then(() => {
      if (!current || change !== pendingVisibilityChange || change.open !== (mounted && visible)) {
        return;
      }

      const notify = afterOpenChange;
      try {
        notify?.(change.open);
      }
      finally {
        if (change === pendingVisibilityChange) pendingVisibilityChange = undefined;
      }
    });

    return () => { current = false; };
  });

  $effect(() => {
    const view = host?.ownerDocument.defaultView;
    if (!view) return;

    const preference = view.matchMedia('(prefers-reduced-motion: reduce)');
    function update() { reducedMotion = preference.matches; }

    update();
    return on(preference, 'change', update);
  });

  $effect.pre(() => {
    const next = providedOpen;

    // Preserves the previous defaultOpen fallback when external control is removed.
    if (next === undefined && previousOwnerOpen !== undefined) internalOpen = initialDefault;
    if (next !== previousOwnerOpen) {
      triggerVisibilityRequest = next ?? initialDefault;
      pendingContentHostCheck = false;
    }
    previousOwnerOpen = next;
  });

  $effect(() => {
    const element = host;
    if (!element) {
      return;
    }

    let observed: Element | undefined;
    const alignToWrapper = 'data-ant-dropdown-align-to-wrapper';

    const update = () => {
      const triggerNode = element.firstElementChild ?? element;
      if (triggerNode !== observed) {
        observer.disconnect();
        observer.observe(element, { childList: true });
        if (triggerNode !== element) {
          observer.observe(triggerNode, { attributeFilter: [alignToWrapper] });
        }
        observed = triggerNode;
      }

      // A composite trigger positions the panel against the whole wrapper, with ARIA on its control.
      positionAnchor = triggerNode.hasAttribute(alignToWrapper) ? element : triggerNode;
      anchor = triggerNode;
      ref = triggerNode;
    };

    const observer = new MutationObserver(update);
    update();
    return () => {
      observer.disconnect();
      ref = undefined;
    };
  });

  $effect(() => {
    if (!anchor || !visible) return;

    const resolvedOpenClass = openClassName === undefined ? `${componentPrefix}-open` : openClassName;
    if (resolvedOpenClass) return connectTooltipOpenClass(anchor, resolvedOpenClass);
  });

  $effect(() => {
    if (anchor) {
      const id = rendered ? customContent ? popupId : menuId : '';
      return connectPopoverTrigger(anchor, id, expanded, customContent ? 'dialog' : 'menu');
    }
  });

  $effect.pre(() => {
    const source = anchor;
    const view = menuView;

    if (!visible) {
      clicked = false;
      focusPending = null;
      search = { text: '', time: 0 };
      if (focusedInPopup() && (source instanceof HTMLElement || source instanceof SVGElement)
        && source.isConnected) {
        untrack(() => restoreTriggerFocus(source));
      }
    }
    else if (view) {
      const key = view.focusKey;
      const focused = focusedInPopup();
      const rowKey = focused instanceof HTMLElement ? focused.dataset.dropdownKey : undefined;
      if (focused === view.element && key !== null || rowKey !== undefined && !view.isEnabled(rowKey)) {
        repairFocus = true;
      }
    }
  });

  $effect(() => {
    const view = menuView;
    void view?.focusKey;
    if (expanded && view && repairFocus) {
      repairFocus = false;
      untrack(() => view.focus());
    }
  });

  $effect(() => {
    if (!expanded) return;

    // A custom renderer can mount Menu in the same update as the popup.
    let cancelled = false;
    void tick().then(() => {
      if (!cancelled && expanded) focusOnOpen();
    });
    return () => { cancelled = true; };
  });

  $effect(() => {
    const surface = popup;
    const source = positionAnchor;
    if (!surface || !source || !presented) {
      return;
    }

    return untrack(() => connectPosition(surface, source));
  });

  usePopupClick(() => popup, captured => {
    const notify = onOverlayClick;
    const refresh = captured ? portal.captureOwnerUpdate(true) : undefined;
    return event => {
      const command = menuClicks.get(event);
      const refreshing = active && command !== 'keyboard'
        && trackPopupRequest(false, command ?? 'content');
      if (refreshing) publishAndResolveHost(() => notify?.(event));
      else {
        notify?.(event);
        refresh?.();
      }
    };
  });

  // Owns the ordinary fit-content insets and the portal projection for this surface.
  function connectPosition(surface: HTMLDivElement, source: Element) {
    const view = surface.ownerDocument.defaultView;
    if (!view) return;

    let projection: InlineStyleLayer;
    const position = createDropdownPosition(surface, () => Boolean(builtinPlacements),
      () => Boolean(getPopupContainer || config.getPopupContainer));
    const disconnect = connectPopup(surface, source, {
      trigger: host,
      get placement() { return builtinPlacements ? requestedPlacement : legacySide; },
      get align() { return builtinPlacements ? undefined : legacyAlignment; },
      get autoAdjustOverflow() { return autoAdjustOverflow; },
      get sourceAlign() { return align; },
      get builtinPlacements() { return builtinPlacements; },
      get alignPoint() { return alignPoint; },
      outsideEvents: 'mouse',
      outsidePointerPress: isNativeOutsidePress,
      get mask() { return mask; },
      get maskClosable() { return maskClosable; },
      get interactive() { return visible; },
      pauseAlignment: () => leaving || popupMotion.state.step === 'start'
        || popupMotion.state.step === 'active',
      maxWidth: '100vw',
      gap: () => untrack(() => designTokens.enabled
        ? (arrow ? designTokens.state.token.sizePopupArrow / 2 : 0)
          + designTokens.state.token.marginXXS : undefined),
      anchorWidthVariable: '--ant-dropdown-anchor-width',
      getAnchorWidth: () => matchTriggerWidth ? undefined : 0,
      getAnchorRect(rect) {
        return alignPoint && pointer ? new DOMRect(pointer.x, pointer.y) : rect;
      },
      measurePopup: () => projection ? surface.getBoundingClientRect() : position.measure(),
      applyPosition,
      portalAlignment: {
        getTarget: portal.getTarget,
        getAuthoredStyle: () => popupStyle,
        getAlignment: () => designTokens.enabled || builtinPlacements
          ? { placement: requestedPlacement, placements: sourcePlacements, align: align ?? {} }
          : undefined,
        fitPopup: createPopupPortalFit(surface, view, probe => {
          const width = surface.style.getPropertyValue('--ant-dropdown-anchor-width');
          probe.style.setProperty('--ant-dropdown-layout-width', 'auto');
          probe.style.setProperty('--ant-dropdown-anchor-width', width);
        }),
        canProject: () => !customMotionName || designTokens.state.token.motion === false
          || reducedMotion
      },
      preserveFocus: false,
      isRelatedTarget: ownsInteractionTarget,
      get onAlign() {
        const notify = onPopupAlign;
        return visible && notify
          ? (position: TooltipPosition) => notify(surface, position.sourceAlign ?? {})
          : undefined;
      },
      onPlacement: (_, current) => updatePlacement(current),
      onDismiss: handleDismiss,
      onVisibilityChange: (next) => {
        shown = next;
        if (!next) {
          menuFocused = false;
          focusedMenu = undefined;
          dismissedFocusTarget = undefined;
          hoveredSurfaces.clear();
        }
      }
    });
    popupConnection = disconnect;

    return disconnectPosition;

    function applyPosition(current: TooltipPosition, next?: InlineStyleLayer) {
      const wasProjected = Boolean(projection);
      projection = next;
      if (next) position.reset();
      if (popupPaint?.node === surface) popupPaint.project(next);
      if (next) {
        position.applyArrow(current);
        return;
      }

      if (builtinPlacements || current.sourceAlign) {
        if (wasProjected || !builtinPlacements) position.measure(true);
        position.apply(current);
      }
      else {
        position.applyViewport(current);
      }
    }

    function disconnectPosition() {
      resumeFocus = visible && Boolean(focusedInPopup());
      closing = true;
      disconnect();
      position.reset();
      if (popupConnection === disconnect) popupConnection = undefined;
      closing = false;
    }
  }

  $effect(() => {
    const source = anchor;
    const surface = popup;
    if (expanded && dismissOnPointScroll && source && surface) {
      return connectPointDismissal(source, surface);
    }
  });

  $effect(() => {
    const surface = popup;
    if (!surface || !expanded || !actions.hide.has('hover')) {
      return;
    }

    const root = portal.getTarget()?.getRootNode() ?? surface.getRootNode();
    return watchPopupMouseLeave(surface, root, ownsInteractionTarget, handlePortaledHoverEnd, {
      ignoreTouch: true
    });
  });

  onDestroy(() => {
    active = false;
    cancelPending();
  });

  function cancelPending() {
    if (pending !== undefined)
      clearTimeout(pending);
    pending = undefined;
  }

  // For prepare, the browser measures the original panel size before scaling begins.
  function preparePopup() {
    popupConnection?.forceAlign();
  }

  function updatePlacement(position: TooltipPosition) {
    const fallback = sourcePlacements[`${position.placement}${legacySuffix}`];
    alignmentClass.update(position.sourceAlign ?? {
      ...sourcePlacements[requestedPlacement], points: fallback?.points
    });
    portalAligned = Boolean(position.sourceAlign);
    if (builtinPlacements || portalAligned) {
      alignedPlacement = position.alignedPlacement;
      arrowStyle = getPopupArrowStyle({
        align: position.sourceAlign, arrowX: position.arrowX, arrowY: position.arrowY
      });
      return;
    }

    actualSide = position.placement === 'top' ? 'top' : 'bottom';
    arrowStyle = undefined;
  }

  // Container scrolling and resize close a menu anchored to viewport coordinates.
  function connectPointDismissal(source: Element, surface: HTMLElement) {
    const document = source.ownerDocument;
    const view = document.defaultView;
    if (!view) return;

    const targets = new Set<EventTarget>([view]);
    const destination = portal.getTarget() ?? surface;
    for (const node of [source, destination]) {
      const root = node.getRootNode();
      if (root instanceof ShadowRoot) targets.add(root);
    }

    function dismiss() {
      if (visible && shown) close('outside');
    }

    function scroll(event: Event) {
      const target = event.target;
      if (target === document || target === view || target instanceof Element
        && (target !== source && target.contains(source)
          || target !== surface && target.contains(surface))) {
        dismiss();
      }
    }

    const dispose = Array.from(targets, target =>
      on(target, 'scroll', scroll, { capture: true, passive: true }));
    dispose.push(on(view, 'resize', dismiss, { passive: true }));
    return () => dispose.forEach(remove => remove());
  }

  function isTriggerDisabled() {
    return resolvedDisabled || anchor?.matches(':disabled, [aria-disabled="true"]');
  }

  function rememberPointer(event: MouseEvent) {
    pointer = { x: event.clientX, y: event.clientY };
  }

  function wanted() {
    return !dismissed && (clicked || menuFocused || hoveredSurfaces.size > 0
      || hovered && actions.show.has('hover'));
  }

  /** Отражает внутренние запросы rc-dropdown, от которых зависит перечитывание getter. */
  function trackPopupRequest(next: boolean, source: 'trigger' | 'menu' | 'content') {
    const popupChanged = popupVisibilityRequest !== next;
    const triggerChanged = source === 'trigger' && triggerVisibilityRequest !== next;
    const refresh = popupChanged || triggerChanged || pendingContentHostCheck;

    if (source === 'trigger') triggerVisibilityRequest = next;
    popupVisibilityRequest = next;
    // Отдельный клик по содержимому даёт ещё одно чтение при следующем запросе.
    pendingContentHostCheck = source === 'content' && popupChanged;
    return refresh;
  }

  /** Перечитывает хост после синхронных обновлений владельца в обработчике. */
  function publishAndResolveHost(publish: () => void) {
    try {
      publish();
    }
    finally {
      if (active) visibilityHostRevision += 1;
    }
  }

  /** Публикует запрос с исходным слушателем даже при смене владельца в bind:open. */
  function publishVisibility(next: boolean, source: DropdownOpenChangeInfo['source']) {
    const changed = next !== isOpen;
    if (!changed && source !== 'menu') return;

    const notify = onOpenChange;
    function publish() {
      if (changed) {
        internalOpen = next;
        open = next;
      }
      notify?.(next, { source });
    }

    if (source === 'menu') publish();
    else if (trackPopupRequest(next, source)) publishAndResolveHost(publish);
    else portal.notifyOwner(publish, true);
  }

  function request(
    next: boolean,
    delay = 0,
    source: DropdownOpenChangeInfo['source'] = 'trigger'
  ) {
    cancelPending();
    const requestAnchor = anchor;
    // The action remains queued if the owner replaces its options before the timer fires.
    const independentAction = actionOverrides;
    // hover combined with contextMenu has no hideAction=hover. Leaving the trigger does not cancel the opening delay.
    const retainedHover = next && delay > 0 && contextMenuTrigger;

    function apply() {
      pending = undefined;
      if (!active) return;

      if (source === 'trigger') {
        const canOpen = !next || !isTriggerDisabled()
          && (independentAction || actionOverrides || wanted()
            || retainedHover && contextMenuTrigger && actions.show.has('hover'));
        if (!canOpen || !requestAnchor?.isConnected || requestAnchor !== anchor) {
          return;
        }
      }

      publishVisibility(next, source);
      if (active && next && visible && shown && focusPending) {
        focusRequestedEdge();
      }
    }

    if (delay) {
      pending = setTimeout(apply, delay);
    }
    else {
      apply();
    }
  }

  function focusRequestedEdge() {
    const edge = focusPending;
    // When the panel reopens quickly, its DOM can stay inert until the next update.
    if (!edge || !popup || popup.inert) return;

    focusPending = null;
    if (menuView) menuView.focus(edge);
    else if (customContent) focusPopover(popup);
  }

  function focusOnOpen() {
    if (focusPending) {
      resumeFocus = false;
      focusRequestedEdge();
      return;
    }
    if (resumeFocus) {
      resumeFocus = false;
      menuView?.focus();
      return;
    }
    if (autoFocus && !focusCustomRoot()) menuView?.focus();
  }

  // A snippet can focus its single focusable root. Menu owns its own rows.
  function focusCustomRoot() {
    if (!customContent || !popup) return false;

    const roots = popup.querySelectorAll(':scope > :not([data-ant-dropdown-arrow])');
    const root = roots[0];
    if (roots.length !== 1 || !(root instanceof HTMLElement || root instanceof SVGElement)
      || root.tabIndex < 0 && !root.hasAttribute('tabindex')
      || menuViews.some(view => view.element === root)) {
      return false;
    }

    root.focus({ preventScroll: true });
    return focusedInPopup() === root;
  }

  // Layout coordinates account for the panel at zero or intermediate scale.
  function layoutTop(element: HTMLElement) {
    let top = element.offsetTop;
    let parent = element.offsetParent;
    while (parent instanceof HTMLElement) {
      top += parent.offsetTop + parent.clientTop;
      parent = parent.offsetParent;
    }
    return top;
  }

  function focusRow(row: HTMLElement, options: FocusOptions = { preventScroll: true }) {
    row.focus(options);
    const level = row.closest<HTMLElement>('ul[data-menu-list]');
    if (!level) return;

    const top = layoutTop(row) - layoutTop(level) - level.clientTop;
    const bottom = top + row.offsetHeight;
    const scrollTop = level.scrollTop;
    const scrollBottom = scrollTop + level.clientHeight;
    if (top < scrollTop + 4) {
      level.scrollTop = top - 4;
    }
    else if (bottom > scrollBottom - 4) {
      level.scrollTop = bottom - level.clientHeight + 4;
    }
  }

  function restoreTriggerFocus(source: HTMLElement | SVGElement) {
    closing = true;
    source.focus({ preventScroll: true });
    closing = false;
  }

  // An outside click can move focus to the same control after requesting close.
  function handleDismiss(reason: 'escape' | 'outside', target?: Node) {
    if (reason === 'outside' && !dismissOnOutsidePress) {
      return;
    }

    const label = target instanceof Element ? target.closest<HTMLLabelElement>('label') : null;
    dismissedFocusTarget = target && focusedInPopup() ? label?.control ?? target : undefined;
    close(reason);
  }

  function close(reason: 'escape' | 'outside' | 'trigger' | 'tab' | 'menu') {
    if (!active) return;

    const previous = { clicked, dismissed, focusPending };
    clicked = false;
    dismissed = true;
    focusPending = null;
    request(false, 0, reason === 'menu' ? 'menu' : 'trigger');
    if (!active) return;

    if (visible) {
      ({ clicked, dismissed, focusPending } = previous);
      return;
    }

    search = { text: '', time: 0 };
    if ((reason === 'escape'
      || reason === 'menu')
      && focusedInPopup()
      && (anchor instanceof HTMLElement || anchor instanceof SVGElement)
      && anchor.isConnected) {
      restoreTriggerFocus(anchor);
    }
  }

  function runMenuCommand(event: MouseEvent | KeyboardEvent, dispatch: () => void) {
    if (event.type === 'click') {
      // Нативный click кнопки при Enter соответствует обработке команды через keydown в React.
      const command = event.detail > 0 || !event.isTrusted ? 'menu' : 'keyboard';
      menuClicks.set(event, command);
    }
    portal.notifyOwner(dispatch);
  }

  function closeFromCommand() {
    const { keepOpen, onOpenChange: notify } = active ? menuCommand : committedMenuCommand;
    if (keepOpen) return;

    // A dispatched command can still report closure after its owner removes the trigger.
    if (active) {
      close('menu');
    }
    else {
      notify?.(false, { source: 'menu' });
    }
  }

  function handleEnter(event: PointerEvent) {
    returningFromPortal = false;
    if (isTriggerDisabled() || event.pointerType === 'touch' || actionOverrides && touched) {
      return;
    }

    enterTrigger(event);
  }

  function handleMouseReturn(event: MouseEvent) {
    if (!returningFromPortal && !actionOverrides) {
      return;
    }

    returningFromPortal = false;
    if (!isTriggerDisabled() && !(actionOverrides && touched)) {
      enterTrigger(event);
    }
  }

  function enterTrigger(event: MouseEvent) {
    hovered = true;
    dismissed = false;
    if (actions.show.has('hover')) {
      rememberPointer(event);
      request(true, getTooltipDelay(mouseEnterDelay));
    }
  }

  function handleLeave(event: PointerEvent) {
    if (event.pointerType === 'touch' || actionOverrides && touched) {
      return;
    }

    hovered = false;
    requestHoverClose();
  }

  // The source trigger also receives compatibility mouse events at its boundaries.
  function handleMouseLeave() {
    if (actionOverrides && !touched) {
      hovered = false;
      requestHoverClose();
    }
  }

  function requestHoverClose() {
    if (actions.hide.has('hover') && (actionOverrides || !wanted())) {
      request(false, getTooltipDelay(mouseLeaveDelay));
    }
  }

  function handleTriggerFocus() {
    if (!active || closing || isTriggerDisabled() || !actions.show.has('focus')) {
      return;
    }

    dismissed = false;
    request(true, getTooltipDelay(focusDelay, 0));
  }

  function handleTriggerBlur(event: FocusEvent) {
    if (closing || !actions.hide.has('focus')
      || event.relatedTarget instanceof Node && host?.contains(event.relatedTarget)) {
      return;
    }

    const target = anchor;
    const delay = getTooltipDelay(blurDelay, 0);
    function dismissAfterBlur() {
      if (active && !closing && target?.isConnected && target === anchor) {
        request(false, delay);
      }
    }

    // A blur with no destination can be caused by removal of the trigger.
    if (event.relatedTarget === null) queueMicrotask(dismissAfterBlur);
    else dismissAfterBlur();
  }

  function handleTouchStart() {
    const show = actions.show.has('touch');
    const hide = actions.hide.has('touch');
    if ((!show && !hide) || isTriggerDisabled()) {
      return;
    }

    if (actionOverrides) touched = true;
    if (visible && hide) {
      close('trigger');
      return;
    }
    if (visible || !show) {
      return;
    }

    clicked = true;
    dismissed = false;
    request(true);
    if (active && !visible) {
      clicked = false;
    }
  }

  function handleClick(event: MouseEvent) {
    if (event.defaultPrevented || isTriggerDisabled()) {
      return;
    }

    const clickToOpen = actions.show.has('click');
    if (actionOverrides) {
      if (visible && clickToHide) close('trigger');
      else if (!visible && clickToOpen) openFromClick(event);
      if (active && (clickToOpen || clickToHide)) touched = false;
      return;
    }
    if (contextMenuTrigger) {
      // A regular click closes a contextMenu panel even without trigger=click.
      if (visible) close('trigger');
      else if (clickToOpen) openFromClick(event);
      return;
    }
    if (!clickToOpen && !(event.detail === 0 && actions.show.has('hover'))) return;

    if (clicked || visible && !wanted()) {
      close('trigger');
    }
    else {
      openFromClick(event);
    }
  }

  function openFromClick(event: MouseEvent) {
    rememberPointer(event);
    clicked = true;
    dismissed = false;
    focusPending = autoFocus || popupRender && event.detail !== 0 ? null : 'first';
    request(true);
  }

  function handleContextMenu(event: MouseEvent) {
    triggerEvents.capture(event);
    if (!triggerEvents.isTriggerEvent(event) || !actions.show.has('contextMenu')
      || event.defaultPrevented || isTriggerDisabled()) {
      return;
    }

    event.preventDefault();
    if (visible && actions.hide.has('contextMenu')) {
      close('trigger');
      return;
    }

    rememberPointer(event);
    clicked = true;
    dismissed = false;
    focusPending = null;
    request(true);
  }

  function handleTriggerKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || isTriggerDisabled()
      || !visible && !actions.show.has('click') && !actions.show.has('hover')) {
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }

    event.preventDefault();
    clicked = true;
    dismissed = false;
    focusPending = event.key === 'ArrowDown' ? 'first' : 'last';
    request(true);
  }

  function enterPopup(surface: HTMLElement, event: PointerEvent) {
    if (!visible || event.pointerType === 'touch') return;

    hoveredSurfaces.add(surface);
    if (actionOverrides) {
      if (actions.show.has('hover')) request(true, getTooltipDelay(mouseEnterDelay));
    }
    else {
      cancelPending();
    }
  }

  function leavePopup(surface: HTMLElement, event: PointerEvent) {
    if (event.pointerType === 'touch') {
      return;
    }

    hoveredSurfaces.delete(surface);
    if (event.relatedTarget instanceof Node && ownsInteractionTarget(event.relatedTarget)) {
      return;
    }

    requestHoverClose();
  }

  function handlePortaledHoverEnd(event: MouseEvent, origin: Node) {
    // The panel and registered submenus already report pointer leave on their own surfaces.
    if (ownsMenuTarget(origin)) {
      return;
    }

    const destination = event.relatedTarget;
    if (destination instanceof Node && host?.contains(destination)) {
      // The trigger's pointerenter precedes mouseout. Its mouseenter follows the leave request.
      returningFromPortal = true;
      hovered = false;
    }

    requestHoverClose();
  }

  function ownsNestedTarget(target: Node) {
    for (const nested of nestedPopups) {
      if (nested.hidden || !nested.isConnected) continue;
      const root = nested.getRootNode();
      if (nested.contains(target) || root instanceof ShadowRoot && root.host === target) {
        return true;
      }
    }
    return false;
  }

  function ownsMenuTarget(target: Node) {
    return Boolean(popup?.contains(target)) || ownsNestedTarget(target);
  }

  function ownsInteractionTarget(target: Node) {
    if (ownsMenuTarget(target)) {
      return true;
    }

    const surface = popup;
    return surface !== undefined && target instanceof Element
      && isPopupFocusWithin(surface, target);
  }

  function focusedInPopup() {
    if (!popup) return undefined;

    let focused = getPopupActiveElement(popup);
    while (focused?.shadowRoot?.activeElement) {
      const inner = focused.shadowRoot.activeElement;
      if (!ownsMenuTarget(inner)) break;
      focused = inner;
    }
    return focused && ownsMenuTarget(focused) ? focused : undefined;
  }

  function handleFocusin(event: FocusEvent) {
    const target = event.composedPath()[0];
    if (target instanceof Node) {
      const owner = menuViews.find(view => view.element.contains(target));
      if (owner || popup?.contains(target)) focusedMenu = owner?.element;
    }

    menuFocused = true;
    dismissedFocusTarget = undefined;
    leavingByTab = false;
    if (!actionOverrides) cancelPending();
  }

  function handleFocusout(event: FocusEvent) {
    const next = event.relatedTarget;
    if (!active || closing) {
      return;
    }

    // Removing the focused popup can dispatch this event before component teardown finishes.
    if (next === null && !leavingByTab) {
      dismissedFocusTarget = undefined;
      return;
    }

    if (!expanded || next instanceof Node && ownsMenuTarget(next)) {
      return;
    }

    const outsideTarget = dismissedFocusTarget;
    dismissedFocusTarget = undefined;

    const clickedOutside = outsideTarget && next instanceof Node
      && (next.contains(outsideTarget) || outsideTarget.contains(next));
    const returnsToTrigger = next instanceof Node && host?.contains(next);
    const maskLocked = mask && maskClosable === false;
    // The native range can move focus before touchstart has a chance to cancel the gesture.
    const focusInRange = next instanceof Element && Boolean(next.closest('[data-ant-slider-range]'));
    const keepOpen = !leavingByTab && (maskLocked || !dismissOnOutsidePress
      || actionOverrides || clickedOutside || returnsToTrigger || focusInRange);
    menuFocused = false;
    focusedMenu = undefined;
    leavingByTab = false;
    if (!keepOpen) {
      close('tab');
    }
  }

  function handleMenuKeydown(event: KeyboardEvent, root: HTMLUListElement) {
    if (!isDropdownMenuKey(event)) return;

    leavingByTab = event.key === 'Tab';
    if (event.key === ' ' || Array.from(event.key).length !== 1) {
      return;
    }

    const target = event.composedPath()[0];
    if (!(target instanceof Element)) return;
    const row = target.closest<HTMLElement>('[data-dropdown-key]');
    if (!row && target !== root) return;
    const level = row?.closest('ul[data-menu-list]') ?? root;

    event.preventDefault();
    const now = Date.now();
    const previous = now - search.time < 1000 ? search.text : '';
    const repeated = previous
      && Array.from(previous).every(
        (character) => character.toLocaleLowerCase() === event.key.toLocaleLowerCase()
      );
    search = { text: repeated ? event.key : previous + event.key, time: now };
    const rows = level.querySelectorAll<HTMLElement>('[data-dropdown-key][role="menuitem"]');
    const commands = Array.from(rows).flatMap(element => {
      const key = element.dataset.dropdownKey;
      if (key === undefined || element.closest('ul[data-menu-list]') !== level
        || element.matches(':disabled, [aria-disabled="true"]')) return [];

      const text = element.dataset.dropdownText
        ?? element.querySelector('[data-ant-dropdown-title]')?.textContent ?? '';
      return [{ key, text, element }];
    });
    const view = menuViews.find(view => view.element === root);
    const current = row?.dataset.dropdownKey ?? view?.focusKey ?? null;
    const key = getDropdownMatch(commands, current, search.text);
    const command = commands.find(command => command.key === key);
    if (command) focusRow(command.element);
  }

  function handlePopupKeydown(event: KeyboardEvent) {
    if (event.key === 'Tab' && !event.defaultPrevented) leavingByTab = true;
  }

  function registerMenu(view: DropdownMenuView) {
    // When the renderer changes, cleanup and the new registration use the same current set.
    registeredMenus.add(view);
    menuViews = [...registeredMenus];
    return () => {
      registeredMenus.delete(view);
      menuViews = [...registeredMenus];
      if (focusedMenu === view.element) focusedMenu = undefined;
    };
  }

  let popupPaint: {
    node: HTMLDivElement;
    project: (styles: InlineStyleLayer) => void;
  } | undefined;

  function connectPopupStyle(surface: HTMLDivElement) {
    const update = connectInlineStyle(surface, true);
    let projection: InlineStyleLayer;
    const connection = { node: surface, project };

    function project(styles: InlineStyleLayer) {
      if (projection || styles) {
        projection = styles;
        paint();
      }
    }

    function paint() {
      const motion = portalMotion;
      update([...popupStyleLayers, projection, projection ? motion : undefined]);
    }

    popupPaint = connection;
    $effect(paint);
    return () => {
      if (popupPaint === connection) popupPaint = undefined;
    };
  }

  // The external portal extends focus and hover across the whole panel. Events from nested DOM bubble normally.
  function registerPopup(surface: HTMLElement) {
    nestedPopups.add(surface);
    const dispose = [
      on(surface, 'pointerenter', event => {
        if (!popup?.contains(surface)) enterPopup(surface, event);
      }),
      on(surface, 'pointerleave', event => {
        if (!popup?.contains(surface)) leavePopup(surface, event);
      }),
      on(surface, 'focusin', event => {
        if (!popup?.contains(surface)) handleFocusin(event);
      }),
      on(surface, 'focusout', event => {
        if (!popup?.contains(surface)) handleFocusout(event);
      })
    ];
    return () => {
      dispose.forEach(disconnect => disconnect());
      nestedPopups.delete(surface);
      hoveredSurfaces.delete(surface);
    };
  }

  function createMenuContext(origin: boolean): DropdownMenuContext {
    return {
      get prefixCls() { return componentPrefix; },
      get menuPrefix() { return menuPrefix; },
      get activeKey() { return origin ? content.menu?.activeKey : undefined; },
      get visible() { return visible; },
      get sourceTheme() { return Boolean(componentTheme.className); },
      get themeStyle() { return componentTheme.style; },
      isFocused: element => menuFocused && (origin && !customContent || focusedMenu === element),
      canActivate: event => active && expanded && !event.defaultPrevented,
      runCommand: runMenuCommand,
      closeCommand: closeFromCommand,
      keydown: handleMenuKeydown,
      focusRow,
      registerMenu,
      registerPopup
    };
  }

  const menuContext = createMenuContext(true);
  const popupContext = createMenuContext(false);
</script>

<style>
  [data-ant-dropdown-trigger] {
    display: inline-block;
    max-width: 100%;
    vertical-align: middle;
  }
  [data-ant-dropdown-root-prefix="ant"][data-ant-dropdown-icon-prefix="anticon"]
    > :global(.ant-btn > .anticon-down),
  [data-ant-dropdown-root-prefix="ant"][data-ant-dropdown-icon-prefix="anticon"]
    > :global(.ant-btn > .ant-btn-icon > .anticon-down) {
    font-size: var(--ant-font-size-icon);
  }
  [data-ant-dropdown-popup] {
    position: var(--ant-overlay-position, fixed);
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    width: var(--ant-dropdown-layout-width, max-content);
    min-width: var(--ant-dropdown-anchor-width, 0px);
    overflow: visible;
  }
  [data-ant-dropdown-popup][data-ant-dropdown-source-align] {
    width: var(--ant-dropdown-layout-width, fit-content);
    right: var(--ant-dropdown-fit-right, auto);
    bottom: var(--ant-dropdown-fit-bottom, auto);
    justify-self: var(--ant-dropdown-fit-justify, unsafe left);
  }
  [data-ant-dropdown-popup][hidden], [data-ant-dropdown-popup]:not(:popover-open) { display: none; }
  [data-ant-dropdown-placement^="top"]:where(:not([data-ant-dropdown-source-theme], [data-ant-dropdown-source-align])) > [data-ant-dropdown-arrow] {
    left: var(--arrow-x, 50%);
    right: auto;
    transform: translateX(-50%) translateY(100%) rotate(180deg);
  }
  [data-ant-dropdown-placement^="bottom"]:where(:not([data-ant-dropdown-source-theme], [data-ant-dropdown-source-align])) > [data-ant-dropdown-arrow] {
    left: var(--arrow-x, 50%);
    right: auto;
    transform: translateX(-50%) translateY(-100%);
  }
  @media (prefers-reduced-motion: reduce) {
    [data-ant-dropdown-popup],
    [data-ant-dropdown-popup] :global([data-ant-dropdown-menu]) {
      animation: none;
      transition: none;
    }
  }
</style>

{#snippet originMenu()}
  <DropdownMenu menu={content.menu} semantics={content.semantics}
    context={menuContext} id={content.menuId} label={content.label}
    labelReference={content.labelReference} labelledby={triggerId}
    bind:nativeElement={list} />
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss}
  scope={`dropdown-prefix:${componentPrefix}:${rootPrefix}${menu?.prefixCls ? `:${menuPrefix}` : ''}`} />{/if}{#if triggerIconCss}<ThemeScopeStyle css={triggerIconCss}
  scope={`dropdown-trigger-icon:${componentPrefix}:${rootPrefix}:${iconPrefix}`} />{/if}{#if mounted && motionCss}<ThemeScopeStyle css={motionCss}
  scope={`dropdown-motion:${componentPrefix}:${rootPrefix}`} />{/if}<span
  data-ant-dropdown-trigger data-ant-dropdown-prefix={componentPrefix}
  data-ant-dropdown-root-prefix={rootPrefix} data-ant-dropdown-menu-prefix={menuPrefix}
  data-ant-dropdown-icon-prefix={iconPrefix} bind:this={host} id={triggerId} role="presentation"
  class={[`${componentPrefix}-trigger`, className]} {style} onpointerenter={handleEnter}
  onmouseenter={handleMouseReturn} onpointerleave={handleLeave} onmouseleave={handleMouseLeave}
  onmouseover={triggerEvents.deliver} onmouseout={triggerEvents.deliver}
  onmousedown={triggerEvents.deliver}
  ontouchstart={handleTriggerTouch} onclick={handleTriggerClick}
  oncontextmenucapture={handleContextMenu} oncontextmenu={triggerEvents.deliver}
  onfocusin={handleTriggerFocusIn} onfocusout={handleTriggerFocusOut}
  onkeydown={handleTriggerKeydown}>{@render children()}</span>
<NoCompactStyle>{#if rendered}
{#if mask}<PopupMask open={visible} prefix={componentPrefix} {popup} container={portal.getTarget()}
  zIndex={layer.zIndex} {forceRender} motion={maskMotion}
  motionEnabled={designTokens.state.token.motion} />{/if}<div
  data-ant-dropdown-popup data-ant-dropdown-prefix={componentPrefix} data-ant-dropdown-root-prefix={rootPrefix} data-ant-dropdown-menu-prefix={menuPrefix} data-ant-dropdown-source-theme={componentTheme.className ? true : undefined}
  data-ant-dropdown-source-align={sourceAligned || undefined}
  data-ant-dropdown-motion data-ant-dropdown-static-motion={!runtimeStyles || undefined}
  data-ant-dropdown-placement={actualPlacement}
  {...popupPortalAttributes} bind:this={popup} id={popupId} popover="manual"
  role={customContent ? 'dialog' : 'presentation'}
  tabindex="-1" aria-label={customContent ? ariaLabel : undefined}
  aria-labelledby={customContent ? ariaLabelledby ?? (ariaLabel ? undefined : triggerId) : undefined}
  hidden
  inert={leaving || undefined} aria-hidden={leaving || undefined} dir={config.direction} class={[
    componentPrefix,
    rootClassName,
    'ant-dropdown-css-var',
    componentTheme.className,
    componentTheme.className && 'ant-dropdown-source-theme',
    config.dropdown?.class,
    semantics.rootClass,
    actualPlacement && `${componentPrefix}-placement-${actualPlacement}`,
    alignmentClass.className,
    config.direction === 'rtl' && `${componentPrefix}-rtl`,
    popupMotion.state.className
  ]} style={untrack(() => popupStyle)}
  {@attach connectPopupStyle} {@attach portal}
  onpointerenter={event => enterPopup(event.currentTarget, event)}
  onpointerleave={event => leavePopup(event.currentTarget, event)}
  onfocusin={handleFocusin} onfocusout={handleFocusout}
  onclick={handlePopupClick}
  onkeydown={customContent ? handlePopupKeydown : undefined}
  onanimationend={popupMotion.end} ontransitionend={popupMotion.end}>
  {#if arrow}<span data-ant-dropdown-arrow class={`${componentPrefix}-arrow`}
    style={arrowStyle} aria-hidden="true"></span>{/if}
  {#if content.renderer}<DropdownPopupContent renderer={content.renderer}
    origin={content.menu ? originMenu : undefined} refresh={refreshContent} context={popupContext} />
  {:else if content.menu}{@render originMenu()}{/if}
</div>
{/if}</NoCompactStyle>
