<script lang="ts">
  import '../style/base.css';
  import '../vendor/tooltip.css';
  import '../popup/overlay-motion.css';
  import '../vendor/overlay-color.css';
  // Applies size, position, and content to the popup surface. Imperative alignment uses the current
  // popup.
  import { getAllContexts, onDestroy, onMount, untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { captureRenderContent } from '../render-content.engine';
  import {
    hasTooltipPopupAncestor, isolateTooltipUnique, useTooltipUnique, type TooltipUniqueOwner
  } from './tooltip-unique.model.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getOverlaySemantics } from '../popup/overlay-semantic.engine';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { getPopupMotionStyle, useOverlayMotion } from '../popup/overlay-motion.svelte';
  import { getPopupArrowStyle, getPopupPlacement } from '../popup/popup-position.engine';
  import type { TooltipPosition } from './tooltip.engine';
  import { getTooltipColor } from './tooltip-color.engine';
  import { getOverlayPrefixCss } from '../popup/overlay-prefix.engine';
  import prefixTemplate from '../vendor/tooltip-prefix.css.js';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { connectInlineStyle } from '../style/inline-style.dom';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { provideZIndex, useZIndex, type ZIndexLayer } from '../popup/z-index-context.svelte';
  import {
    connectTooltipDescription, connectTooltipOpenClass, defaultTooltipContainer
  } from './tooltip.dom';
  import {
    getTooltipArrow,
    getTooltipDefaultPlacements,
    getTooltipDelay,
    getTooltipPlacementConfig,
    hasTooltipContent,
    isTooltipCorner
  } from './tooltip.engine';
  import {
    connectPopup, isNativeOutsidePress, isPopupFocusWithin, watchPortaledPopupLeave,
    type PopupConnection
  } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import PopupMask from '../popup/PopupMask.svelte';
  import { usePopupClick } from '../popup/popup-click.model.svelte';
  import { usePopupAlignmentClass } from '../popup/popup-alignment-class.model.svelte';
  import { usePopupStretch } from '../popup/popup-stretch.model.svelte';
  import {
    capturePopupBodyOverride, resolvePopupAlignmentOverrides, resolvePopupAutoDestroy
  } from '../popup/popup-surface.engine';
  import { usePopupBodyOverride } from '../popup/popup-surface.model.svelte';
  import { createPopupPortalFit } from '../popup/popup-portal-fit.dom';
  import { watchPopupViewport } from '../popup/popup-geometry.dom';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import type { TooltipPopupProps } from './tooltip-popup.types';
  import type { TooltipSemanticProps } from './tooltip.types';
  import PopupContentContext from '../popup/PopupContentContext.svelte';

  let props: TooltipPopupProps = $props();
  let {
    title,
    contentAvailable,
    color,
    prefixCls,
    openClassName,
    destroyOnHidden,
    fresh,
    open: rawOpen,
    id: providedId,
    disabled,
    forceRender,
    zIndex,
    zIndexLayer,
    anchor,
    portalAnchor,
    describe,
    trigger,
    alignPoint,
    anchorPoint,
    onViewportChange,
    placement = 'top',
    align,
    builtinPlacements,
    onPopupAlign,
    arrow,
    autoAdjustOverflow = true,
    getPopupContainer,
    semanticProps,
    preparedSemantics,
    ownerClassName,
    sourceAnchor = false,
    sourcePortalGeometry = false,
    unique,
    outsideEvents,
    onDismiss,
    onHoverChange
  } = $derived(props);

  const config = useConfig();
  const componentTheme = useComponentTheme('Tooltip');
  const designTokens = useDesignTokenContext();
  const group = useTooltipUnique();
  if (group) isolateTooltipUnique();
  const context = group ? getAllContexts() : undefined;
  const grouped = $derived(Boolean(group
    && (unique ?? semanticProps?.unique) !== false && !hasTooltipPopupAncestor(anchor)));
  let prefix = $derived(config.getPrefixCls('tooltip', prefixCls));
  const runtimeStyles = untrack(() => props.runtimeStyles) ?? useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getOverlayPrefixCss('tooltip', prefix, prefixTemplate));
  let resolvedOpenClassName = $derived(openClassName || semanticProps?.openClassName || `${prefix}-open`);
  const generatedId = $props.id();
  let resolvedId = $derived((providedId ?? semanticProps?.id) || `ant-tooltip-${generatedId}`);
  let resolvedDisabled = $derived(disabled ?? semanticProps?.disabled ?? false);
  let open = $derived(rawOpen && !resolvedDisabled);
  let force = $derived(forceRender ?? semanticProps?.forceRender ?? false);
  const localLayer = useZIndex('container', () => zIndex ?? semanticProps?.zIndex);
  const layer = $derived(zIndexLayer ?? localLayer);
  provideZIndex(() => layer.contextZIndex);
  let popup = $state<HTMLSpanElement>();
  let mounted = $state(false);
  usePopupClick(() => popup, () => semanticProps?.onPopupClick);
  let connection: PopupConnection | undefined;
  let actualPlacement = $state(untrack(() => placement));
  let actualPosition = $state.raw<TooltipPosition>();
  const surfaceOptions = $derived(grouped ? group?.surfaceOverrides : semanticProps);
  const popupAlignment = $derived(resolvePopupAlignmentOverrides(
    surfaceOptions, align ?? semanticProps?.align
  ));
  let configuredPlacements = $derived(builtinPlacements ?? semanticProps?.builtinPlacements);
  let configuredContainer = $derived(
    getPopupContainer || semanticProps?.getTooltipContainer || config.getPopupContainer
  );
  // The portal owns the built-in tooltip fallback. Semantic props reflect configuration.
  let container = $derived(configuredContainer
    || (sourceAnchor ? defaultTooltipContainer : undefined));
  let alignCallback = $derived(onPopupAlign ?? semanticProps?.onPopupAlign);
  const classResolver = $derived(semanticProps?.getPopupClassNameFromAlign);
  const pointAlignment = $derived(Boolean((alignPoint ?? semanticProps?.alignPoint) && !grouped));
  let explicitGeometry = $derived(Boolean(
    popupAlignment.direct || popupAlignment.align || configuredPlacements
  ));
  const hasAlignmentCallback = $derived(Boolean(alignCallback || classResolver));
  let customPosition = $derived(pointAlignment || explicitGeometry || hasAlignmentCallback);
  let arrowConfig = $derived(getTooltipArrow(arrow, config.tooltip?.arrow));
  const sourcePortal = $derived(sourcePortalGeometry && !grouped && Boolean(configuredContainer));
  let sourceGeometry = $derived(
    sourceAnchor || sourcePortal || Boolean(config.tooltip) || typeof arrow === 'object'
    || typeof autoAdjustOverflow === 'object' || explicitGeometry || pointAlignment
  );
  const destroyFromOwner = $derived(destroyOnHidden ?? semanticProps?.destroyOnHidden ?? false);
  const destroy = $derived(grouped
    ? destroyFromOwner : resolvePopupAutoDestroy(semanticProps, destroyFromOwner));
  let localClassNames = $derived(ownerClassName
    ? { root: ownerClassName } : semanticProps?.classNames);
  const resolvedPlacements = $derived(preparedSemantics?.builtinPlacements || configuredPlacements
    || getTooltipDefaultPlacements(
      getTooltipPlacementConfig(arrowConfig, designTokens.state.token), autoAdjustOverflow
    ));
  let callbackProps = $derived<TooltipSemanticProps>({
    ...(semanticProps ?? {
      title,
      open: rawOpen,
      placement,
      arrow,
      color,
      prefixCls,
      openClassName,
      destroyOnHidden,
      alignPoint,
      align,
      builtinPlacements,
      onPopupAlign,
      id: providedId,
      disabled,
      forceRender,
      zIndex
    }),
    ...(ownerClassName ? { classNames: localClassNames } : {}),
    trigger: semanticProps?.trigger || config.tooltip?.trigger
      || (config.tooltip ? 'hover' : ['hover', 'focus']),
    mouseEnterDelay: semanticProps?.mouseEnterDelay ?? config.tooltip?.mouseEnterDelay ?? 0.1,
    mouseLeaveDelay: semanticProps?.mouseLeaveDelay ?? config.tooltip?.mouseLeaveDelay ?? 0.1,
    getPopupContainer: configuredContainer,
    destroyOnHidden: destroyFromOwner,
    builtinPlacements: resolvedPlacements
  });
  const alignmentClass = usePopupAlignmentClass(() => classResolver, () => {
    const name = popupAlignment.placementName;
    return name === null ? undefined : resolvedPlacements[name ?? placement];
  });
  let classPlacement = $derived.by(() => {
    if (classResolver) {
      return getPopupPlacement(resolvedPlacements, alignmentClass.alignment, pointAlignment);
    }
    if (!customPosition) {
      return open ? actualPlacement : placement;
    }
    const align = actualPosition?.sourceAlign;
    return align
      ? getPopupPlacement(resolvedPlacements, align, pointAlignment) : undefined;
  });
  let arrowPositionStyle = $derived(customPosition && actualPosition ? getPopupArrowStyle({
    align: actualPosition.sourceAlign,
    arrowX: actualPosition.arrowX,
    arrowY: actualPosition.arrowY
  }) : '');
  let semantics = $derived(preparedSemantics ?? getOverlaySemantics(
    config.tooltip,
    localClassNames,
    semanticProps?.styles,
    callbackProps
  ));
  let colorInfo = $derived(getTooltipColor(color, prefix));
  // Trigger overrides replace the authored root even when the supplied value is empty.
  const hasClassOverride = $derived(surfaceOptions && Object.hasOwn(surfaceOptions, 'popupClassName'));
  const hasStyleOverride = $derived(surfaceOptions && Object.hasOwn(surfaceOptions, 'popupStyle'));
  const stretch = usePopupStretch(
    () => grouped ? undefined : semanticProps?.stretch,
    () => hasStyleOverride ? surfaceOptions?.popupStyle : semantics.styles.root,
    () => popupStyle.refresh()
  );
  let sourcePlacement = $derived(sourceGeometry || hasAlignmentCallback || stretch.enabled);
  let rootClasses = $derived(hasClassOverride ? [prefix, surfaceOptions?.popupClassName] : [
    prefix,
    'ant-tooltip-css-var',
    componentTheme.className,
    colorInfo.className,
    config.direction === 'rtl' && `${prefix}-rtl`,
    semanticProps?.rootClassName,
    config.tooltip?.class,
    semantics.classNames.root
  ]);
  let rootBaseLayers = $derived([
    componentTheme.style,
    layer.style,
    hasStyleOverride ? undefined : colorInfo.arrowStyle
  ]);
  let rootLayers = $derived([...rootBaseLayers, stretch.style]);
  let rootStyle = $derived(serializeInlineStyleLayers(rootLayers));
  let containerLayers = $derived([
    inlineStyleText(semantics.styles.container) || undefined,
    colorInfo.overlayStyle
  ]);
  const arrowStyle = $derived(inlineStyleText(arrowPositionStyle, semantics.styles.arrow) || undefined);
  let refresh = $derived(fresh ?? semanticProps?.fresh ?? false);
  let available = $derived(contentAvailable ?? hasTooltipContent(title));
  const visible = $derived(open && available);
  const motion = useOverlayMotion(() => popup, () => ({
    visible,
    forceRender: force,
    enabled: designTokens.state.token.motion !== false,
    defaultName: semanticProps ? `${config.getPrefixCls()}-zoom-big-fast` : undefined,
    customName: semanticProps?.motion?.motionName,
    surface: semanticProps,
    hiddenClassName: `${prefix}-hidden`,
    destroyOnHidden: destroy,
    preparePosition: () => connection?.align(),
    afterOpenChange: settleVisibility
  }));
  const bodyOverride = usePopupBodyOverride(
    () => grouped ? undefined : surfaceOptions,
    () => mounted,
    () => !grouped && (visible || force && motion.renderContent)
  );
  let payload = $derived({
    id: resolvedId,
    title,
    body: bodyOverride.current,
    layers: containerLayers,
    classes: [`${prefix}-container`, semantics.classNames.container],
    customColor: colorInfo.overlayStyle.length > 0
  });
  let cached = $state.raw(untrack(capturePayload));
  let rendered = $derived(open || refresh ? payload : cached);
  let id = $derived(rendered.id);
  const initialContainerStyle = untrack(() => serializeInlineStyleLayers(rendered.layers));
  const initialStyle = untrack(() => rootStyle);
  const popupStyle = createOverlayStyle(() => [
    ...rootBaseLayers,
    stretch.withPhase(getPopupMotionStyle(motion.style, layer.zIndex))
  ]);
  const owner: TooltipUniqueOwner | undefined = context && {
    view: {
      kind: 'tooltip',
      get id() { return resolvedId; },
      get prefix() { return prefix; },
      get direction() { return config.direction; },
      get content() { return title; },
      get available() { return available; },
      get rootClasses() { return rootClasses; },
      get containerClasses() { return payload.classes; },
      get backgroundClasses() {
        return [`${prefix}-css-var`, componentTheme.className, semantics.classNames.container];
      },
      get rootLayers() { return [designTokens.style, ...rootLayers]; },
      get containerLayers() { return containerLayers; },
      get presetBackground() { return colorInfo.presetBackground; },
      get customColor() { return payload.customColor; },
      get anchor() { return anchor; },
      get trigger() { return trigger; },
      get placement() { return placement; },
      get autoAdjustOverflow() { return autoAdjustOverflow; },
      get sourcePlacement() {
        return sourceGeometry
          ? getTooltipPlacementConfig(arrowConfig, designTokens.state.token) : undefined;
      },
      get placementName() { return popupAlignment.placementName; },
      get sourceAlign() { return explicitGeometry ? popupAlignment.align ?? {} : undefined; },
      get placements() { return resolvedPlacements; },
      get classFromAlignment() { return classResolver; },
      get surfaceOverrides() { return semanticProps; },
      get gap() {
        return designTokens.enabled || isTooltipCorner(placement) || sourceGeometry
          ? designTokens.state.token.marginXXS : undefined;
      },
      get motion() { return designTokens.state.token.motion !== false; },
      get defaultMotionName() { return `${config.getPrefixCls()}-zoom-big-fast`; },
      get motionName() { return semanticProps?.motion?.motionName; },
      get outsideEvents() { return outsideEvents; },
      outsidePointerPress: isNativeOutsidePress,
      get mask() { return semanticProps?.mask; },
      get maskMotion() { return semanticProps?.maskMotion; },
      get zIndex() { return layer.zIndex; },
      onDismiss: reason => onDismiss(reason),
      onHoverChange: next => onHoverChange?.(next)
    },
    context,
    isOpen: () => Boolean(grouped && visible && anchor?.isConnected)
  };
  const presented = $derived(visible || motion.leaving);
  let renderContent = $derived(
    motion.renderContent && (!destroy || mounted && (force || visible || motion.retained))
  );
  let initialized = false;
  const portal = createPopupContainer(() => ({
    open: !grouped && (force || presented),
    reference: portalAnchor ?? anchor,
    getPopupContainer: grouped ? undefined : container,
    themeStyle: rootStyle
  }), () => {
    for (const key of Object.keys(props) as (keyof TooltipPopupProps)[]) {
      if (key !== 'anchorPoint') void props[key];
    }
    props.observeContainerInputs?.();
  }, () => anchorPoint);
  const popupPortalAttributes = portal.prepareAttributes();

  $effect(() => props.registerContainerRefresh?.(refreshContainerAfterOwnerUpdate));

  /** Перепроверяет хост отдельной подсказки после обновления разметки владельца. */
  function refreshContainerAfterOwnerUpdate() {
    if (!grouped && configuredContainer) portal.refreshAfterOwnerUpdate();
  }

  onMount(() => { mounted = true; });
  onDestroy(() => { if (owner) group?.release(owner); });

  $effect(() => {
    if (!group || !owner) return;
    if (!grouped) {
      untrack(() => group.release(owner));
      return;
    }

    const next = owner.isOpen();
    untrack(() => {
      const delay = next ? semanticProps?.mouseEnterDelay ?? config.tooltip?.mouseEnterDelay
        : semanticProps?.mouseLeaveDelay ?? config.tooltip?.mouseLeaveDelay;
      group.request(owner, next, getTooltipDelay(delay));
    });
  });

  $effect.pre(() => {
    // The first forced render receives the current payload. Later updates while hidden use fresh.
    if (!mounted && bodyOverride.current) {
      return;
    }
    if (open || refresh || force && !initialized) {
      cached = capturePayload();
    }
    if (open || force) {
      initialized = true;
    }
    else if (destroy) initialized = false;
  });

  function capturePayload() {
    const current = payload;
    return {
      ...current,
      title: captureRenderContent(current.title),
      body: capturePopupBodyOverride(current.body)
    };
  }

  function containerStyle(node: HTMLElement) {
    const update = connectInlineStyle(node);
    $effect(() => update(rendered.layers));
  }

  export function getPopupElement() {
    return grouped && owner ? group?.surfaceFor(owner)?.getPopupElement() : popup;
  }

  export function forceAlign() {
    untrack(() => {
      if (grouped && owner) group?.surfaceFor(owner)?.forceAlign();
      else if (open && available) connection?.forceAlign();
    });
  }

  /** Проверяет настроенный хост после обновления владельца отдельной панели. */
  export function notifyContainerOwner(callback: () => void, includeRetained = false) {
    if (!grouped && configuredContainer) portal.notifyOwner(callback, includeRetained);
    else callback();
  }

  function settleVisibility(next: boolean) {
    if (next) connection?.align();
    semanticProps?.afterOpenChange?.(next);
  }

  $effect(() => {
    if (grouped && !(visible && group?.owner === owner && group?.open)) return;
    if (describe && available && !resolvedDisabled) {
      return typeof describe === 'function' ? describe(id) : connectTooltipDescription(describe, id);
    }
  });

  $effect(() => {
    if (anchor && open && available) {
      return connectTooltipOpenClass(anchor, resolvedOpenClassName);
    }
  });

  $effect(() => {
    if (pointAlignment && visible && anchor && popup && onViewportChange) {
      return watchPopupViewport(anchor, popup, onViewportChange, portal.getTarget());
    }
  });

  $effect(() => {
    const surface = popup;
    const reference = anchor;
    const source = trigger;

    if (!surface || !reference || !presented) {
      return;
    }

    const view = surface.ownerDocument.defaultView;
    const portalFit = view && createPopupPortalFit(surface, view);
    const disconnect = untrack(() => connectPopup(surface, reference, {
      trigger: source,
      get interactive() { return visible; },
      stretch,
      get maxWidth() { return stretch.hasAuthorMaxWidth ? false : undefined; },
      pauseAlignment: () => motion.pauseAlignment,
      get placement() { return placement; },
      get alignPoint() { return pointAlignment; },
      get anchorPoint() { return pointAlignment ? anchorPoint : undefined; },
      get autoAdjustOverflow() { return autoAdjustOverflow; },
      get sourcePlacement() {
        return sourcePlacement
          ? getTooltipPlacementConfig(arrowConfig, designTokens.state.token) : undefined;
      },
      get placementName() { return popupAlignment.placementName; },
      get sourceAlign() { return customPosition ? popupAlignment.align ?? {} : undefined; },
      get builtinPlacements() { return configuredPlacements; },
      get onAlign() {
        return customPosition ? (position: TooltipPosition) => {
          actualPosition = position;
          alignCallback?.(surface, position.sourceAlign ?? {});
        } : undefined;
      },
      onVisibilityChange: shown => {
        if (shown && customPosition) {
          queueMicrotask(() => {
            if (open && available) connection?.forceAlign();
          });
        }
      },
      gap: () => untrack(() => designTokens.enabled || isTooltipCorner(placement) || sourcePlacement
        ? (arrowConfig.show ? designTokens.state.token.sizePopupArrow / 2 : 0)
          + designTokens.state.token.marginXXS : undefined),
      get outsideEvents() { return semanticProps?.mask ? 'mouse' : outsideEvents; },
      get outsidePointerPress() { return semanticProps?.mask ? undefined : isNativeOutsidePress; },
      get mask() { return semanticProps?.mask; },
      get maskClosable() { return semanticProps?.maskClosable; },
      onDismiss: reason => onDismiss(reason),
      isRelatedTarget: target => isPopupFocusWithin(surface, target),
      portalAlignment: {
        getTarget: () => configuredContainer ? portal.getTarget() : undefined,
        getAuthoredStyle: () => rootStyle,
        get fitPopup() { return stretch.fitsPortal ? portalFit ?? undefined : undefined; }
      },
      applyPosition: popupStyle.position,
      onPlacement: (next, position) => {
        actualPlacement = next;
        alignmentClass.update(position.sourceAlign ?? {
          ...resolvedPlacements[placement], points: resolvedPlacements[next]?.points
        });
      }
    }));
    connection = disconnect;

    return () => {
      connection = undefined;
      disconnect();
    };
  });

  $effect(() => {
    const surface = popup;
    if (!surface || !visible || !onHoverChange) {
      return;
    }

    const root = portal.getTarget()?.getRootNode() ?? surface.getRootNode();
    return watchPortaledPopupLeave(surface, root, () => onHoverChange?.(false));
  });
</script>

<style>
  [data-ant-tooltip] {
    position: var(--ant-overlay-position, fixed);
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
  }
  [data-ant-tooltip][hidden], [data-ant-tooltip]:not(:popover-open) { display: none; }
  [data-ant-tooltip-container] {
    display: block;
    max-height: calc(100dvh - 16px);
    overflow: auto;
    overflow-wrap: anywhere;
  }
  [data-ant-placement="top"] > [data-ant-tooltip-arrow], [data-ant-placement="bottom"] > [data-ant-tooltip-arrow] { left: var(--arrow-x, 50%); }
  [data-ant-placement="left"] > [data-ant-tooltip-arrow], [data-ant-placement="right"] > [data-ant-tooltip-arrow] { top: var(--arrow-y, 50%); }
  /* With no getter, the upstream portal isolates the parent popup's private contrast. */
  :global([data-ant-overlay-color]) [data-ant-tooltip][data-ant-tooltip-inline] { --ant-tooltip-overlay-color: initial; }
  @media (prefers-reduced-motion: reduce) {
    [data-ant-tooltip], [data-ant-tooltip-container] {
      animation: none;
      transition: none;
    }
  }
</style>

{#if prefixCss && (!grouped || group?.owner === owner)}<ThemeScopeStyle css={prefixCss}
  scope={`tooltip-prefix:${prefix}`} />{/if}{#if !grouped}
{#if semanticProps?.mask && renderContent}
  <PopupMask open={visible} {prefix} {popup} container={portal.getTarget()} zIndex={layer.zIndex}
    forceRender={force} motion={semanticProps.maskMotion} motionEnabled={designTokens.state.token.motion} />
{/if}<!-- svelte-ignore
  a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions
  (The popup observes clicks bubbling from its content.) --><span
  {...popupPortalAttributes} bind:this={popup} {id} role="tooltip" popover="manual"
  hidden dir={config.direction}
  inert={motion.leaving || undefined}
  data-ant-tooltip="" data-ant-placement={classPlacement} data-ant-overlay-motion={motion.zoom}
  data-ant-tooltip-inline={!container || undefined} class={[
    rootClasses,
    classPlacement && `${prefix}-placement-${classPlacement}`,
    alignmentClass.className,
    motion.className
  ]} style={initialStyle}
  {@attach popupStyle.attach} {@attach portal}
  onpointerenter={(event) => {
      if (event.pointerType !== 'touch')
        onHoverChange?.(true);
    }} onpointerleave={event => {
      if (event.pointerType !== 'touch'
        && !isPopupFocusWithin(event.currentTarget, event.relatedTarget)) {
        onHoverChange?.(false);
      }
    }} onclick={handlePopupClick}
  onanimationend={motion.end} ontransitionend={motion.end}>
  {#if arrowConfig.show}<span data-ant-tooltip-arrow="" class={[`${prefix}-arrow`, semantics.classNames.arrow]}
    style={arrowStyle} aria-hidden="true"></span>{/if}
  {#if rendered.body}{#if bodyOverride.ready && renderContent}<PopupContentContext>
    <RenderContent value={rendered.body.content} />
  </PopupContentContext>{/if}{:else}<span data-ant-tooltip-container="" class={rendered.classes}
    data-ant-overlay-color={rendered.customColor || undefined}
    style={initialContainerStyle} {@attach containerStyle}
    tabindex="-1">{#if renderContent}<PopupContentContext>
      <RenderContent value={rendered.title} />
    </PopupContentContext>{/if}</span>{/if}
</span>{/if}
