<script lang="ts">
  import '../style/base.css';
  import '../vendor/popover.css';
  import '../popup/overlay-motion.css';
  import '../vendor/overlay-color.css';
  // Manages the Popover trigger and content. Focus, hover, and dismissal use the current open
  // state.
  import PopupContentContext from '../popup/PopupContentContext.svelte';
  import { getAllContexts, onDestroy, onMount, untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import {
    captureRenderContent, hasContentSlot, hasRenderableSection, isContentRenderer
  } from '../render-content.engine';
  import { useConfig } from '../config-provider/config-context';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getOverlaySemantics } from '../popup/overlay-semantic.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { createPopupOpenState } from '../popup/popup-open.model.svelte';
  import { getPopupMotionStyle, useOverlayMotion } from '../popup/overlay-motion.svelte';
  import { getPopupArrowStyle, getPopupPlacement, getPopupPlacements } from '../popup/popup-position.engine';
  import { getTooltipColor } from '../tooltip/tooltip-color.engine';
  import { getOverlayPrefixCss } from '../popup/overlay-prefix.engine';
  import prefixTemplate from '../vendor/popover-prefix.css.js';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { connectInlineStyle } from '../style/inline-style.dom';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { consumePopconfirmTheme } from './popover-theme-context';
  import {
    connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin,
    watchPortaledPopupLeave, type PopupConnection
  } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import PopupMask from '../popup/PopupMask.svelte';
  import { usePopupClick } from '../popup/popup-click.model.svelte';
  import { usePopupTriggerEvents } from '../popup/popup-trigger-events.model.svelte';
  import { usePopupAlignmentClass } from '../popup/popup-alignment-class.model.svelte';
  import { usePopupStretch } from '../popup/popup-stretch.model.svelte';
  import {
    capturePopupBodyOverride, hasPopupBodyOverride, resolvePopupAlignmentOverrides, resolvePopupAutoDestroy
  } from '../popup/popup-surface.engine';
  import { usePopupBodyOverride } from '../popup/popup-surface.model.svelte';
  import { createPopupPortalFit } from '../popup/popup-portal-fit.dom';
  import {
    getPopupEventPoint, watchPopupViewport, type PopupPoint
  } from '../popup/popup-geometry.dom';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { connectPopoverTrigger, focusPopover } from './popover.dom';
  import { connectTooltipOpenClass } from '../tooltip/tooltip.dom';
  import {
    hasTooltipPopupAncestor, useTooltipUnique, type TooltipUniqueOwner
  } from '../tooltip/tooltip-unique.model.svelte';
  import {
    canDismissTooltipOnOutsidePress,
    getTooltipArrow,
    getTooltipDelay,
    getTooltipOutsidePressEvents,
    getTooltipPlacementConfig,
    isTooltipCorner,
    resolveTooltipActions
  } from '../tooltip/tooltip.engine';
  import type { TooltipPosition } from '../tooltip/tooltip.engine';
  import type {
    PopoverProps,
    PopoverRef,
    PopoverSemanticProps,
    PopoverTrigger
  } from './popover.types';

  let {
    ref = $bindable<PopoverRef | undefined>(),
    open = $bindable<boolean | undefined>(),
    open: providedOpen,
    ...props
  }: PopoverProps & { ref?: PopoverRef } = $props();
  let {
    children,
    id: providedId,
    title,
    content,
    color,
    prefixCls,
    openClassName,
    defaultOpen = false,
    onOpenChange,
    destroyOnHidden,
    forceRender = false,
    fresh = false,
    zIndex,
    trigger,
    placement = 'top',
    arrow,
    autoAdjustOverflow = true,
    mouseEnterDelay,
    mouseLeaveDelay,
    getPopupContainer,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    'aria-busy': ariaBusy,
    popupClass,
    rootClassName,
    classNames,
    styles,
    class: className = '',
    style
  } = $derived(props);

  const config = useConfig();
  let prefix = $derived(config.getPrefixCls('popover', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getOverlayPrefixCss('popover', prefix, prefixTemplate));
  let resolvedOpenClassName = $derived(openClassName || `${prefix}-open`);
  const designTokens = useDesignTokenContext();
  const layer = useZIndex('container', () => zIndex);
  provideZIndex(() => layer.contextZIndex);
  const group = useTooltipUnique();
  const context = group ? getAllContexts() : undefined;
  let anchor = $state<Element>();
  const grouped = $derived(Boolean(
    group && props.unique === true && !hasTooltipPopupAncestor(anchor)
  ));
  const tooltipTheme = useComponentTheme('Tooltip');
  const componentTheme = useComponentTheme('Popover');
  const popconfirm = consumePopconfirmTheme();
  const isPopconfirm = Boolean(popconfirm);
  const confirmTheme = isPopconfirm ? useComponentTheme('Popconfirm') : undefined;
  let resolvedTrigger = $derived<PopoverTrigger | readonly PopoverTrigger[]>(
    trigger || config.popover?.trigger || (config.popover ? 'hover' : ['hover', 'focus'])
  );
  let enterDelay = $derived(mouseEnterDelay ?? config.popover?.mouseEnterDelay ?? 0.1);
  let leaveDelay = $derived(mouseLeaveDelay ?? config.popover?.mouseLeaveDelay ?? 0.1);
  const { actions, direct: directAction, overrides: actionOverrides } = $derived(
    resolveTooltipActions(resolvedTrigger, props)
  );
  const outsideEvents = $derived(getTooltipOutsidePressEvents(actions.hide, actionOverrides));
  const clickToHide = $derived(actions.hide.has('click') || actions.hide.has('contextMenu'));
  const localConfirmationActions = $derived(isPopconfirm && Array.isArray(trigger));
  const confirmationTouch = $derived(isPopconfirm && Boolean(config.popconfirm)
    || localConfirmationActions && supports('focus'));
  const sourceTouch = $derived(actionOverrides || Boolean(config.popover) || confirmationTouch);
  const sourceTrigger = $derived(sourceTouch || resolvedTrigger.length === 0
    || localConfirmationActions || supports('contextMenu'));
  let providedArrow = $derived(
    isPopconfirm ? getTooltipArrow(arrow, config.popconfirm?.arrow) : arrow
  );
  let arrowConfig = $derived(getTooltipArrow(providedArrow, config.popover?.arrow));
  let callbackProps = $derived<PopoverSemanticProps>({
    ...props,
    open: providedOpen,
    placement,
    ...isPopconfirm ? { arrow: providedArrow } : {},
    trigger: resolvedTrigger,
    mouseEnterDelay: enterDelay,
    mouseLeaveDelay: leaveDelay,
    styles,
    classNames
  });
  let semantics = $derived(getOverlaySemantics(
    config.popover,
    classNames,
    styles,
    callbackProps
  ));
  let popupThemeStyle = $derived(
    [tooltipTheme.style, componentTheme.style, confirmTheme?.style].filter(Boolean).join(';')
      || undefined
  );
  let colorInfo = $derived(getTooltipColor(color, prefix));
  const surfaceOptions = $derived(grouped ? group?.surfaceOverrides : props);
  const popupAlignment = $derived(resolvePopupAlignmentOverrides(surfaceOptions, props.align));
  const hasClassOverride = $derived(surfaceOptions && Object.hasOwn(surfaceOptions, 'popupClassName'));
  const hasStyleOverride = $derived(surfaceOptions && Object.hasOwn(surfaceOptions, 'popupStyle'));
  const stretch = usePopupStretch(
    () => grouped ? undefined : props.stretch,
    () => hasStyleOverride ? surfaceOptions?.popupStyle : semantics.styles.root,
    () => popupStyle.refresh()
  );
  let rootBaseLayers = $derived([
    popupThemeStyle,
    layer.style,
    hasStyleOverride ? undefined : colorInfo.arrowStyle
  ]);
  let rootLayers = $derived([...rootBaseLayers, stretch.style]);
  let rootStyle = $derived(serializeInlineStyleLayers(rootLayers));
  let containerLayers = $derived([
    inlineStyleText(semantics.styles.container) || undefined,
    colorInfo.overlayStyle
  ]);
  const popupStyle = createOverlayStyle(() => [
    ...rootBaseLayers,
    stretch.withPhase(getPopupMotionStyle(motion.style, layer.zIndex))
  ]);
  const generatedId = $props.id();
  const fallbackId = `ant-popover-${generatedId}`;
  const titleId = `${fallbackId}-title`;
  const openState = createPopupOpenState(() => providedOpen, untrack(() => defaultOpen));
  const rawOpen = $derived(openState.value);
  let host = $state<HTMLSpanElement>();
  const triggerEvents = usePopupTriggerEvents(() => host, () => props);
  const handleTriggerClick = triggerEvents.forward(handleClick);
  const handleTriggerContextMenu = triggerEvents.forward(handleContextMenu);
  const handleTriggerTouch = triggerEvents.forward(handleTouchStart);
  const handleTriggerFocusIn = triggerEvents.forward(handleFocus);
  const handleTriggerFocusOut = triggerEvents.forward(handleBlur);
  let popup = $state<HTMLDivElement>();
  usePopupClick(() => popup, () => popconfirm?.onPopupClick ?? props.onPopupClick);
  const initialStyle = untrack(() => rootStyle);
  let shown = $state(false);
  let actualPlacement = $state(untrack(() => placement));
  let actualPosition = $state.raw<TooltipPosition>();
  let connection: PopupConnection | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let hovered = false;
  let focused = false;
  let popupHovered = false;
  let popupFocused = false;
  let outsidePressReset: ReturnType<typeof setTimeout> | undefined;
  let clicked = false;
  let anchorPoint = $state.raw<PopupPoint>();
  let dismissed = false;
  let touched = false;
  let closing = false;
  let focusOnShow = false;
  let resumeFocus: HTMLElement | undefined;
  let active = true;
  let mounted = $state(false);
  const pointAlignment = $derived(Boolean(props.alignPoint && !grouped));
  let explicitGeometry = $derived(Boolean(
    popupAlignment.direct || popupAlignment.align || props.builtinPlacements
  ));
  const classResolver = $derived(props.getPopupClassNameFromAlign);
  const hasAlignmentCallback = $derived(Boolean(props.onPopupAlign || classResolver));
  let customPosition = $derived(pointAlignment || explicitGeometry || hasAlignmentCallback);
  let sourceGeometry = $derived(typeof arrow === 'object'
    || Boolean(config.popover) || isPopconfirm && Boolean(config.popconfirm)
    || typeof autoAdjustOverflow === 'object' || explicitGeometry || pointAlignment);
  let sourcePlacement = $derived(sourceGeometry || hasAlignmentCallback || stretch.enabled);
  let positionPlacements = $derived.by(() => {
    if (props.builtinPlacements) {
      return props.builtinPlacements;
    }

    const source = getTooltipPlacementConfig(arrowConfig, designTokens.state.token);
    const placements = getPopupPlacements(
      source.pointAtCenter ?? false,
      source.arrowWidth,
      source.offset,
      source.radius,
      autoAdjustOverflow
    );
    for (const align of Object.values(placements)) align.htmlRegion = 'visibleFirst';
    return placements;
  });
  const alignmentClass = usePopupAlignmentClass(() => classResolver, () => {
    const name = popupAlignment.placementName;
    return name === null ? undefined : positionPlacements[name ?? placement];
  });
  let classPlacement = $derived.by(() => {
    if (classResolver) {
      return getPopupPlacement(positionPlacements, alignmentClass.alignment, pointAlignment);
    }
    if (!customPosition) {
      return shown ? actualPlacement : placement;
    }
    const align = actualPosition?.sourceAlign;
    return align ? getPopupPlacement(positionPlacements, align, pointAlignment) : undefined;
  });
  let arrowPositionStyle = $derived(customPosition && actualPosition ? getPopupArrowStyle({
    align: actualPosition.sourceAlign,
    arrowX: actualPosition.arrowX,
    arrowY: actualPosition.arrowY
  }) : '');
  let sections = $derived({ heading: resolveSection(title), body: resolveSection(content) });
  const sectionsAvailable = $derived(sections.heading.present || sections.body.present);
  const hasBodyOverride = $derived(hasPopupBodyOverride(props));
  let available = $derived(sectionsAvailable || hasBodyOverride);
  let visible = $derived(available && !props.disabled && rawOpen);
  const destroy = $derived(grouped ? destroyOnHidden ?? false
    : resolvePopupAutoDestroy(props, destroyOnHidden));
  const motion = useOverlayMotion(() => popup, () => ({
    visible: !grouped && visible,
    forceRender: !grouped && forceRender,
    enabled: designTokens.state.token.motion !== false,
    defaultName: `${config.getPrefixCls()}-zoom-big`,
    customName: props.motion?.motionName,
    surface: props,
    hiddenClassName: `${prefix}-hidden`,
    destroyOnHidden: destroy,
    preparePosition: () => connection?.align(),
    afterOpenChange: settleVisibility
  }));
  const bodyOverride = usePopupBodyOverride(
    () => grouped ? undefined : surfaceOptions,
    () => mounted,
    () => !grouped && (visible || forceRender && motion.renderContent)
  );
  const presented = $derived(!grouped && (visible || motion.leaving));
  let payload = $derived({
    id: providedId || fallbackId,
    title: sections.heading.value,
    content: sections.body.value,
    body: bodyOverride.current,
    hasTitle: sections.heading.present,
    hasBody: sections.body.present,
    layers: containerLayers,
    containerClasses: [`${prefix}-container`, semantics.classNames.container],
    titleClasses: [`${prefix}-title`, semantics.classNames.title],
    contentClasses: [`${prefix}-content`, semantics.classNames.content],
    titleStyle: inlineStyleText(semantics.styles.title) || undefined,
    contentStyle: inlineStyleText(semantics.styles.content) || undefined,
    customColor: colorInfo.overlayStyle.length > 0
  });
  let cached = $state.raw(untrack(capturePayload));
  let rendered = $derived(visible || fresh ? payload : cached);
  let id = $derived(rendered.id);
  let renderContent = $derived(
    motion.renderContent && (!destroy || mounted && (forceRender || visible || motion.retained))
  );
  let rootClasses = $derived(hasClassOverride ? [prefix, surfaceOptions?.popupClassName] : [
    prefix,
    designTokens.enabled && 'ant-popover-css-var',
    designTokens.enabled && designTokens.state.key,
    designTokens.enabled && designTokens.state.hashId,
    popupClass,
    colorInfo.className,
    config.direction === 'rtl' && `${prefix}-rtl`,
    rootClassName,
    config.popover?.class,
    semantics.classNames.root
  ]);
  const owner: TooltipUniqueOwner | undefined = context && {
    view: {
      kind: 'dialog',
      get id() { return payload.id; },
      get prefix() { return prefix; },
      get direction() { return config.direction; },
      get content() { return sharedBody; },
      get available() { return available; },
      get rootClasses() { return rootClasses; },
      get containerClasses() { return payload.containerClasses; },
      get backgroundClasses() {
        return [`${prefix}-css-var`, designTokens.state.key, semantics.classNames.container];
      },
      get rootLayers() { return [designTokens.style, ...rootLayers]; },
      get containerLayers() { return containerLayers; },
      get presetBackground() { return colorInfo.presetBackground; },
      get customColor() { return payload.customColor; },
      get anchor() { return anchor; },
      get trigger() { return host; },
      get placement() { return placement; },
      get autoAdjustOverflow() { return autoAdjustOverflow; },
      get sourcePlacement() {
        return sourceGeometry
          ? getTooltipPlacementConfig(arrowConfig, designTokens.state.token) : undefined;
      },
      get placementName() { return popupAlignment.placementName; },
      get sourceAlign() { return explicitGeometry ? popupAlignment.align ?? {} : undefined; },
      get placements() { return positionPlacements; },
      get classFromAlignment() { return classResolver; },
      get surfaceOverrides() { return props; },
      get gap() {
        return designTokens.enabled || isTooltipCorner(placement) || sourceGeometry
          ? designTokens.state.token.marginXXS : undefined;
      },
      get motion() { return designTokens.state.token.motion !== false; },
      get defaultMotionName() { return `${config.getPrefixCls()}-zoom-big`; },
      get motionName() { return props.motion?.motionName; },
      get ariaLabel() { return ariaLabel; },
      get ariaLabelledby() {
        return getPanelLabel(hasPopupBodyOverride(surfaceOptions), sections.heading.present);
      },
      get ariaDescribedby() {
        return getPanelDescription(hasPopupBodyOverride(surfaceOptions));
      },
      get ariaBusy() { return ariaBusy; },
      get outsideEvents() { return outsideEvents; },
      outsidePointerPress: isNativeOutsidePress,
      get mask() { return props.mask; },
      get maskMotion() { return props.maskMotion; },
      get zIndex() { return layer.zIndex; },
      onDismiss: dismiss,
      get onPopupClick() { return popconfirm?.onPopupClick; },
      onHoverChange: handlePopupHover,
      onFocusIn: handlePopupFocus,
      onFocusOut: handlePopupBlur,
      onHidden: clearPopupIntent,
      onTransfer: transferPopup
    },
    context,
    isOpen: () => Boolean(grouped && visible && anchor?.isConnected)
  };
  const shared = $derived(grouped && owner ? group?.surfaceFor(owner) : undefined);
  const activePopup = $derived(grouped ? shared?.getPopupElement() : popup);
  const displayed = $derived(grouped ? Boolean(group?.open && shared?.isShowing()) : shown);
  let initialized = false;
  const initialContainerStyle = untrack(() => serializeInlineStyleLayers(rendered.layers));
  const portal = createPopupContainer(() => ({
    open: !grouped && (forceRender || presented),
    // The wrapper binding is available before the anchor observer on first mount.
    reference: anchor?.isConnected ? anchor : host?.firstElementChild ?? host,
    getPopupContainer: getPopupContainer || props.getTooltipContainer || config.getPopupContainer,
    themeStyle: rootStyle
  }), () => {
    Object.values(props);
    if (!grouped) void openState.localOpen;
  }, () => grouped ? undefined : anchorPoint);
  const popupPortalAttributes = portal.prepareAttributes();

  function containerStyle(node: HTMLElement) {
    const update = connectInlineStyle(node);
    $effect(() => update(rendered.layers));
  }

  $effect.pre(() => {
    // The first forced render receives current props. Later closed updates depend on fresh.
    if (!mounted && bodyOverride.current) {
      return;
    }
    if (visible || fresh || forceRender && !initialized) {
      cached = capturePayload();
    }
    if (visible || forceRender) {
      initialized = true;
    }
    else if (destroy) initialized = false;
  });

  /** Evaluates producer output with the source's section rules and retains native direct values. */
  function resolveSection(source: PopoverProps['title']) {
    if (isContentRenderer(source)) {
      const value = source.render();
      return { value, present: hasContentSlot(value) };
    }

    return { value: source, present: hasRenderableSection(source) };
  }

  function capturePayload() {
    const current = payload;
    return {
      ...current,
      title: captureRenderContent(current.title),
      content: captureRenderContent(current.content),
      body: capturePopupBodyOverride(current.body)
    };
  }

  /** Keeps explicit Popover labels and drops generated references to replaced sections. */
  function getPanelLabel(customBody: boolean, hasHeading: boolean) {
    if (ariaLabel || customBody && isPopconfirm) {
      return undefined;
    }

    return ariaLabelledby ?? (hasHeading && !customBody ? titleId : undefined);
  }

  /** Uses the confirmation description only while its own section is rendered. */
  function getPanelDescription(customBody: boolean) {
    return customBody && isPopconfirm ? undefined : ariaDescribedby;
  }

  function settleVisibility(next: boolean) {
    if (next) connection?.align();
    if (!grouped) props.afterOpenChange?.(next);
  }

  onMount(() => {
    mounted = true;
    const disconnectOwner = popconfirm?.registerOwnerUpdate(portal.notifyOwner);
    ref = {
      get nativeElement() { return active ? anchor : undefined; },
      get popupElement() { return active ? activePopup : undefined; },
      forceAlign: () => untrack(() => {
        if (active && visible) {
          if (grouped) shared?.forceAlign();
          else connection?.forceAlign();
        }
      })
    };

    return () => {
      disconnectOwner?.();
      ref = undefined;
    };
  });

  $effect(() => {
    const element = host;

    if (!element) {
      return;
    }

    function update() {
      anchor = element!.firstElementChild ?? element;
    }

    update();
    const observer = new MutationObserver(update);
    observer.observe(element, { childList: true });

    return () => observer.disconnect();
  });

  $effect(() => {
    if (!group || !owner) return;
    if (!grouped) {
      untrack(() => group.release(owner));
      return;
    }

    const next = owner.isOpen();
    untrack(() => group.request(owner, next, getTooltipDelay(next ? enterDelay : leaveDelay)));
  });

  $effect(() => {
    if (anchor && available) {
      const controls = grouped ? (group?.owner === owner ? payload.id : '') : id;
      return connectPopoverTrigger(anchor, controls, visible && displayed);
    }
  });

  $effect(() => {
    if (anchor && visible) {
      return connectTooltipOpenClass(anchor, resolvedOpenClassName);
    }
  });

  $effect(() => {
    const surface = activePopup;
    if (visible && displayed && surface && !surface.inert && focusOnShow) {
      focusOnShow = false;
      focusPopover(surface);
    }
  });

  $effect.pre(() => {
    const source = anchor;
    const surface = activePopup;

    if (visible) {
      return;
    }

    clicked = false;
    focusOnShow = false;
    // Restore focus before removing the conditional snippet and hiding the surface.
    untrack(() => restoreTriggerFocus(surface, source));
  });

  function restoreTriggerFocus(surface: HTMLDivElement | undefined, source: Element | undefined) {
    if (surface?.contains(getPopupActiveElement(surface)) && source instanceof HTMLElement
      && source.isConnected) {
      closing = true;
      source.focus({ preventScroll: true });
      closing = false;
    }
  }

  function clearPopupIntent() {
    popupFocused = false;
    popupHovered = false;
  }

  function transferPopup(surface: HTMLDivElement) {
    clearPopupIntent();
    if (active) restoreTriggerFocus(surface, anchor);
  }

  $effect(() => {
    if (pointAlignment && visible && clickToHide && anchor && popup) {
      return watchPopupViewport(anchor, popup, () => dismiss('trigger'), portal.getTarget());
    }
  });

  $effect(() => {
    const surface = popup;
    const source = anchor;

    if (!surface || !source || !presented) {
      return;
    }

    // Updates position without hiding and showing the surface again, preserving input and focus.
    const view = surface.ownerDocument.defaultView;
    const portalFit = view && createPopupPortalFit(surface, view);
    const disconnect = untrack(() => connectPopup(surface, source, {
      trigger: host,
      get interactive() { return visible; },
      stretch,
      pauseAlignment: () => motion.pauseAlignment,
      get outsideEvents() { return props.mask ? 'mouse' : outsideEvents; },
      get outsidePointerPress() { return props.mask ? undefined : isNativeOutsidePress; },
      get mask() { return props.mask; },
      get maskClosable() { return props.maskClosable; },
      get placement() {
        return placement;
      },
      get alignPoint() { return pointAlignment; },
      get anchorPoint() { return pointAlignment ? anchorPoint : undefined; },
      get autoAdjustOverflow() {
        return autoAdjustOverflow;
      },
      get sourcePlacement() {
        return sourcePlacement
          ? getTooltipPlacementConfig(arrowConfig, designTokens.state.token) : undefined;
      },
      get placementName() { return popupAlignment.placementName; },
      get sourceAlign() { return customPosition ? popupAlignment.align ?? {} : undefined; },
      get builtinPlacements() { return props.builtinPlacements; },
      get onAlign() {
        return customPosition ? (position: TooltipPosition) => {
          actualPosition = position;
          props.onPopupAlign?.(surface, position.sourceAlign ?? {});
        } : undefined;
      },
      get maxWidth() { return stretch.hasAuthorMaxWidth ? false : '100vw'; },
      gap: () => untrack(() => designTokens.enabled || isTooltipCorner(placement) || sourcePlacement
        ? (arrowConfig.show ? designTokens.state.token.sizePopupArrow / 2 : 0)
          + designTokens.state.token.marginXXS : undefined),
      preserveFocus: false,
      isRelatedTarget: target => isPopupFocusWithin(surface, target),
      portalAlignment: {
        getTarget: portal.getTarget,
        getAuthoredStyle: () => rootStyle,
        get fitPopup() { return stretch.fitsPortal ? portalFit ?? undefined : undefined; }
      },
      applyPosition: popupStyle.position,
      onPlacement: (next, position) => {
        actualPlacement = next;
        alignmentClass.update(position.sourceAlign ?? {
          ...positionPlacements[placement], points: positionPlacements[next]?.points
        });
      },
      onDismiss: dismiss,
      onVisibilityChange: (next) => {
        shown = next;
        if (next && customPosition) {
          queueMicrotask(() => {
            if (visible) connection?.forceAlign();
          });
        }
        if (!next) {
          clearPopupIntent();
        }
        else if (resumeFocus?.isConnected) {
          resumeFocus.focus({ preventScroll: true });
          resumeFocus = undefined;
        }
        else if (focusOnShow) {
          focusOnShow = false;
          focusPopover(surface);
        }
      }
    }));
    connection = disconnect;

    return () => {
      connection = undefined;
      resumeFocus = surface.contains(getPopupActiveElement(surface))
        ? getPopupActiveElement(surface) as HTMLElement
        : undefined;

      closing = true;
      disconnect();
      closing = false;
    };
  });

  $effect(() => {
    const surface = popup;
    if (!surface || !visible) {
      return;
    }

    const root = portal.getTarget()?.getRootNode() ?? surface.getRootNode();
    return watchPortaledPopupLeave(surface, root, () => handlePopupHover(false));
  });

  onDestroy(() => {
    active = false;
    cancelPending();
    clearTimeout(outsidePressReset);
    if (owner) group?.release(owner);
  });

  function cancelPending() {
    if (pending !== undefined)
      clearTimeout(pending);
    pending = undefined;
  }

  function supports(kind: PopoverTrigger) {
    return typeof resolvedTrigger === 'string'
      ? resolvedTrigger === kind : resolvedTrigger.includes(kind);
  }

  function wanted() {
    return !dismissed
      && (clicked
        || popupHovered
        || popupFocused
        || hovered
        && supports('hover')
        || focused
        && supports(
          'focus'
        ));
  }

  /** Применяет запрос к привязке и учитывает изменения хоста в уже подготовленной панели. */
  function publishOpen(next: boolean) {
    const notifyOpen = onOpenChange;

    function publish() {
      openState.setLocal(next);
      open = next;
      notifyOpen?.(next);
    }

    portal.notifyOwner(publish, next && !grouped);
  }

  function request(next: boolean, delay = 0) {
    cancelPending();
    const target = anchor;
    // Removing overrides does not cancel an upstream action already in progress.
    const independentActions = actionOverrides;

    function apply() {
      pending = undefined;
      if (!active
        || !sectionsAvailable && (next || hasBodyOverride)
        || !target?.isConnected
        || target !== anchor
        || !independentActions && !actionOverrides && next
        && !wanted()) {
        return;
      }

      if (next !== rawOpen) {
        publishOpen(next);
      }

      // The binding or notification can remove the trigger and its surface.
      if (!active || !next) {
        return;
      }

      // A rejected open request must leave the next click free to open the panel.
      if (!visible) {
        clicked = false;
        focusOnShow = false;
        return;
      }

      const surface = activePopup;
      if (displayed && focusOnShow && surface && !surface.inert) {
        focusOnShow = false;
        focusPopover(surface);
      }
    }

    if (delay !== 0) {
      pending = setTimeout(apply, delay);
    }
    else {
      apply();
    }
  }

  function handleEnter(event: PointerEvent) {
    if (event.pointerType === 'touch' || sourceTouch && touched) {
      return;
    }

    hovered = true;
    dismissed = false;
    if (actions.show.has('hover')) {
      anchorPoint = getPopupEventPoint(event);
      request(true, getTooltipDelay(enterDelay));
    }
  }

  function handleLeave(event: PointerEvent) {
    if (event.pointerType === 'touch' || sourceTouch && touched) {
      return;
    }

    hovered = false;
    if (sourceTrigger ? actions.hide.has('hover') : !wanted())
      request(false, getTooltipDelay(leaveDelay));
  }

  function handleFocus(event: FocusEvent) {
    focused = true;
    if (!active
      || closing
      || !displayed
      && event.relatedTarget instanceof Node
      && activePopup?.contains(
        event.relatedTarget
      )) {
      return;
    }

    dismissed = false;
    if (actions.show.has('focus'))
      request(true, (props.focusDelay ?? 0) * 1000);
  }

  function handleBlur(event: FocusEvent) {
    const target = anchor;
    const followsOutsidePress = outsidePressReset !== undefined;
    function closeIfOutside() {
      if (!active || !target?.isConnected || target !== anchor || closing) {
        return;
      }
      if (event.relatedTarget instanceof Node && host?.contains(event.relatedTarget)) {
        return;
      }

      focused = false;
      if (!actionOverrides && event.relatedTarget instanceof Node
        && activePopup?.contains(event.relatedTarget)) {
        return;
      }

      clicked = false;
      if (!followsOutsidePress && (sourceTrigger ? actions.hide.has('focus') : !wanted())) {
        request(false, (props.blurDelay ?? 0) * 1000);
      }
    }
    // Native blur without a relatedTarget also fires when the focused DOM is removed.
    if (event.relatedTarget === null) {
      queueMicrotask(closeIfOutside);
    }
    else {
      closeIfOutside();
    }
  }

  function handleClick(event: MouseEvent) {
    const show = actions.show.has('click');
    if (event.defaultPrevented && !actionOverrides || !show && !clickToHide
      || anchor?.matches(':disabled, [aria-disabled="true"]')) {
      return;
    }

    if (actionOverrides) {
      if (visible && clickToHide) {
        dismiss('trigger');
      }
      else if (!visible && show) {
        showByClick(event);
      }
    }
    else if (clicked || visible && (sourceTrigger || !wanted())) {
      dismiss('trigger');
    }
    else if (show) {
      showByClick(event);
    }
    if (active && sourceTouch) {
      touched = false;
    }
  }

  function showByClick(event?: MouseEvent) {
    if (event) anchorPoint = getPopupEventPoint(event);
    clicked = !directAction;
    dismissed = false;
    focusOnShow = !sourceTrigger;
    request(true);
  }

  function handleContextMenu(event: MouseEvent) {
    if (!actions.show.has('contextMenu')
      || anchor?.matches(':disabled, [aria-disabled="true"]')) {
      return;
    }

    event.preventDefault();
    if (visible && actions.hide.has('contextMenu')) {
      dismiss('trigger');
    }
    else {
      anchorPoint = getPopupEventPoint(event);
      clicked = !directAction;
      dismissed = false;
      request(true);
    }
  }

  function handleTouchStart() {
    if (!sourceTouch || !actions.show.has('touch') && !actions.hide.has('touch')
      || anchor?.matches(':disabled, [aria-disabled="true"]')) {
      return;
    }

    touched = true;
    if (visible && actions.hide.has('touch')) {
      dismiss('trigger');
    }
    else if (!visible && actions.show.has('touch')) showByClick();
  }

  function handlePopupHover(next: boolean) {
    if (!active || !activePopup?.isConnected) {
      return;
    }

    if (actionOverrides) {
      if (next) {
        if (actions.show.has('hover') && visible) request(true, getTooltipDelay(enterDelay));
      }
      else if (actions.hide.has('hover')) request(false, getTooltipDelay(leaveDelay));
      return;
    }
    if (sourceTrigger && !supports('hover')) {
      return;
    }

    popupHovered = next;
    if (next) {
      cancelPending();
    }
    else if (sourceTrigger ? supports('hover') : !wanted())
      request(false, getTooltipDelay(leaveDelay));
  }

  function handlePopupFocus() {
    if (!active || !activePopup?.isConnected || actionOverrides) {
      return;
    }

    popupFocused = true;
    cancelPending();
  }

  function handlePopupBlur(event: FocusEvent) {
    if (event.relatedTarget instanceof Node && activePopup?.contains(event.relatedTarget)) {
      return;
    }

    popupFocused = false;
    const followsOutsidePress = outsidePressReset !== undefined;
    function closeIfOutside() {
      if (!active
        || !host?.isConnected
        || !activePopup?.isConnected
        || closing
        || !displayed
        || event.relatedTarget instanceof Node
        && host?.contains(
          event.relatedTarget
        )) {
        return;
      }

      // Route click dismissal through the mask gate even when the press moves focus.
      if (actionOverrides || (props.mask || sourceTrigger) && !supports('focus')) {
        return;
      }

      clicked = false;
      if (!followsOutsidePress && !wanted()) {
        request(false);
      }
    }
    // On remove(), the browser fires blur before detaching the DOM and before Svelte cleanup.
    if (event.relatedTarget === null) {
      const previousHost = activePopup?.parentNode;
      queueMicrotask(() => {
        // A detached host can blur the field while the panel moves to its replacement.
        if (previousHost?.isConnected !== false) closeIfOutside();
      });
    }
    else {
      closeIfOutside();
    }
  }

  function dismiss(reason: 'escape' | 'outside' | 'trigger') {
    if (reason === 'outside'
      && !canDismissTooltipOnOutsidePress(actions.hide, props.mask || actionOverrides)) {
      return;
    }

    if (reason === 'outside') {
      // Pointer dismissal precedes the browser's focus change for the same press.
      clearTimeout(outsidePressReset);
      outsidePressReset = setTimeout(() => { outsidePressReset = undefined; }, 0);
    }

    const previous = { clicked, dismissed, focusOnShow };
    clicked = false;
    dismissed = true;
    focusOnShow = false;
    request(false);
    if (!active) {
      return;
    }
    if (visible) {
      ({ clicked, dismissed, focusOnShow } = previous);
      return;
    }
    if (reason === 'escape') restoreTriggerFocus(activePopup, anchor);
  }
</script>

<style>
  .ant-popover-trigger {
    display: inline-block;
    max-width: 100%;
    vertical-align: middle;
  }
  [data-ant-popover] {
    position: var(--ant-overlay-position, fixed);
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
  }
  [data-ant-popover][hidden], [data-ant-popover]:not(:popover-open) { display: none; }
  [data-ant-popover-container] {
    box-sizing: border-box;
    max-height: calc(100dvh - 16px);
    overflow: auto;
    overflow-wrap: anywhere;
  }
  [data-ant-popover-title],
  [data-ant-popover][data-ant-custom-prefix] [data-ant-popover-title] { min-width: min(var(--ant-popover-title-min-width), calc(100vw - 48px)); }
  [data-ant-placement="top"] > [data-ant-popover-arrow], [data-ant-placement="bottom"] > [data-ant-popover-arrow] { left: var(--arrow-x, 50%); }
  [data-ant-placement="left"] > [data-ant-popover-arrow], [data-ant-placement="right"] > [data-ant-popover-arrow] { top: var(--arrow-y, 50%); }
  @media (prefers-reduced-motion: reduce) {
    [data-ant-popover], [data-ant-popover-container] {
      animation: none;
      transition: none;
    }
  }
</style>

{#snippet popupSections(sections: typeof payload)}
  {#if sections.hasTitle}<div data-ant-popover-title="" id={titleId}
    class={sections.titleClasses} style={sections.titleStyle}><RenderContent value={sections.title} /></div>{/if}
  {#if sections.hasBody}<div class={sections.contentClasses}
    style={sections.contentStyle}><RenderContent value={sections.content} /></div>{/if}
{/snippet}

{#snippet sharedBody()}{@render popupSections(payload)}{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`popover-prefix:${prefix}`} />{/if}<span
  bind:this={host} role="presentation" class={['ant-popover-trigger', className]} {style}
  onpointerenter={handleEnter} onpointerleave={handleLeave}
  onmouseover={triggerEvents.deliver} onmouseout={triggerEvents.deliver}
  onmousedown={triggerEvents.deliver} onfocusin={handleTriggerFocusIn} onfocusout={handleTriggerFocusOut}
  onclick={handleTriggerClick} oncontextmenu={handleTriggerContextMenu} ontouchstart={handleTriggerTouch}
>{@render children()}</span>
{#if !grouped}
{#if props.mask && renderContent}
  <PopupMask open={visible} {prefix} {popup} container={portal.getTarget()} zIndex={layer.zIndex}
    {forceRender} motion={props.maskMotion} motionEnabled={designTokens.state.token.motion} />
{/if}<PopupContentContext>
<!-- svelte-ignore a11y_click_events_have_key_events (The root receives bubbled clicks from accessible controls.) -->
<div {...popupPortalAttributes} bind:this={popup} {id} role="dialog" popover="manual"
  hidden tabindex="-1" dir={config.direction}
  inert={motion.leaving || undefined}
  data-ant-popover="" data-ant-custom-prefix={prefix !== 'ant-popover' || undefined}
  data-ant-placement={classPlacement} data-ant-overlay-motion={motion.zoom}
  aria-label={ariaLabel} aria-labelledby={getPanelLabel(Boolean(rendered.body), rendered.hasTitle)}
  aria-describedby={getPanelDescription(Boolean(rendered.body))} aria-busy={ariaBusy} class={[
        rootClasses,
        classPlacement && `${prefix}-placement-${classPlacement}`,
        alignmentClass.className,
        motion.className
      ]} style={initialStyle}
    {@attach popupStyle.attach} {@attach portal}
    onpointerenter={(event) => {
      if (event.pointerType !== 'touch')
        handlePopupHover(true);
    }} onpointerleave={event => {
      if (event.pointerType !== 'touch'
        && !isPopupFocusWithin(event.currentTarget, event.relatedTarget)) {
        handlePopupHover(false);
      }
    }} onfocusin={handlePopupFocus}
    onfocusout={handlePopupBlur} onclick={handlePopupClick}
    onanimationend={motion.end} ontransitionend={motion.end}>
  {#if arrowConfig.show}<div data-ant-popover-arrow="" class={[`${prefix}-arrow`, semantics.classNames.arrow]}
    style={inlineStyleText(arrowPositionStyle, semantics.styles.arrow) || undefined}
    aria-hidden="true"></div>{/if}
  {#if rendered.body}{#if bodyOverride.ready && renderContent}
    <RenderContent value={rendered.body.content} />
  {/if}{:else}<div data-ant-popover-container="" class={rendered.containerClasses}
    data-ant-overlay-color={rendered.customColor || undefined}
    style={initialContainerStyle} {@attach containerStyle}>
    {#if renderContent}{@render popupSections(rendered)}{/if}
  </div>{/if}
</div>
</PopupContentContext>{/if}
