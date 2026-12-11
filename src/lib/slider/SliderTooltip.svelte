<script lang="ts">
  // Slider owns visibility. The tooltip adapts input actions, tracks a pointer point per handle,
  // and shares popup motion and geometry with standalone Tooltip.
  import { onDestroy } from 'svelte';
  import { on } from 'svelte/events';
  import { useConfig } from '../config-provider/config-context';
  import { isContentRenderer } from '../render-content.engine';
  import { getPopupEventPoint, type PopupPoint } from '../popup/popup-geometry.dom';
  import { hasPopupBodyOverride } from '../popup/popup-surface.engine';
  import { usePopupTriggerListeners } from '../popup/popup-trigger-events.model.svelte';
  import {
    getTooltipContent, getTooltipDelay, hasTooltipContent, resolveTooltipActions
  } from '../tooltip/tooltip.engine';
  import type { SliderTooltipConfig, TooltipContent, TooltipPlacement } from '../tooltip/tooltip.types';
  import TooltipPopup from '../tooltip/TooltipPopup.svelte';
  import { observeSliderHandle, sliderHandleContains } from './slider-handle.dom';
  import {
    createSliderTooltipEvents, isSliderRangeOutsidePress, type SliderTooltipHosts
  } from './slider-tooltip-events.dom';

  let {
    options,
    hosts,
    anchor,
    trigger,
    sliderRoot,
    ownerClassName,
    title,
    requestTitle = title,
    ownerDisabled = false,
    open,
    placement,
    listenToInput = false,
    onDismiss,
    onHoverChange,
    onAnchorHoverChange
  }: {
    options?: SliderTooltipConfig | false;
    hosts: SliderTooltipHosts;
    anchor?: HTMLDivElement;
    trigger?: HTMLInputElement;
    sliderRoot?: HTMLDivElement;
    ownerClassName: string;
    title: TooltipContent;
    requestTitle?: TooltipContent;
    ownerDisabled?: boolean;
    open: boolean;
    placement: TooltipPlacement;
    listenToInput?: boolean;
    onDismiss: () => void;
    onHoverChange?: (hovered: boolean) => void;
    onAnchorHoverChange?: (hovered: boolean) => void;
  } = $props();

  const config = useConfig();
  const tooltip = $derived(options === false ? undefined : options);
  const overlay = $derived(ownerDisabled ? undefined : tooltip?.overlay);
  const contentSource = $derived(getTooltipContent(title, overlay));
  const content = $derived(isContentRenderer(contentSource) ? contentSource.render() : contentSource);
  const requestSource = $derived(getTooltipContent(requestTitle, overlay));
  const formatterEnabled = $derived(tooltip?.formatter !== null);
  const panelOpen = $derived(open && formatterEnabled);
  const contentAvailable = $derived(hasTooltipContent(contentSource)
    || panelOpen && hasPopupBodyOverride(tooltip));
  const readTriggerListeners = usePopupTriggerListeners(() =>
    listenToInput ? tooltip : undefined
  );
  // Upstream Slider supplies the provider as the primary Tooltip getter.
  const popupContainer = $derived(tooltip?.getPopupContainer || config.getPopupContainer);
  const tooltipPrefix = $derived(config.getPrefixCls('tooltip', tooltip?.prefixCls));
  const tooltipTrigger = $derived(tooltip?.trigger ?? config.tooltip?.trigger ?? 'hover');
  const { actions, overrides: actionOverrides } = $derived(
    resolveTooltipActions(tooltipTrigger, tooltip)
  );
  const enterDelay = $derived(tooltip?.mouseEnterDelay ?? config.tooltip?.mouseEnterDelay ?? 0.1);
  const leaveDelay = $derived(tooltip?.mouseLeaveDelay ?? config.tooltip?.mouseLeaveDelay ?? 0.1);
  const clickToHide = $derived(actions.hide.has('click') || actions.hide.has('contextMenu'));
  const delegated = $derived(tooltip?.onOpenChange !== undefined || tooltip?.trigger !== undefined
    || actionOverrides);
  const visible = $derived(panelOpen && !tooltip?.disabled);
  let anchorPoint = $state.raw<PopupPoint>();
  let lastInput: HTMLInputElement | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let renderedBlurRequest: ReturnType<typeof readBlurRequest>;
  let active = true;

  $effect.pre(() => {
    // Removing a focused input can dispatch blur before the node is detached.
    renderedBlurRequest = listenToInput ? readBlurRequest() : undefined;
  });

  $effect(() => {
    const input = trigger;
    if (input !== lastInput) {
      lastInput = input;
      anchorPoint = undefined;
    }
    if (!input || !listenToInput) {
      return;
    }
    return connectInput(input, onAnchorHoverChange, sliderRoot);
  });

  onDestroy(() => {
    active = false;
    cancelRequest();
  });

  function cancelRequest() {
    if (pending !== undefined) clearTimeout(pending);
    pending = undefined;
  }

  /** Resolves the close settings for the rendered focus action. */
  function readBlurRequest() {
    if (!actions.hide.has('focus')) {
      return undefined;
    }

    const current = panelOpen;
    const delay = getTooltipDelay(tooltip?.blurDelay, 0);

    return { current, delay };
  }

  function notify(next: boolean, current: boolean) {
    if (!active || !trigger?.isConnected || next === current || !hasTooltipContent(requestSource)) {
      return;
    }
    const callback = tooltip?.onOpenChange;
    if (callback) {
      const { refreshAfterOwnerUpdate } = hosts;
      callback(next);
      refreshAfterOwnerUpdate();
    }
  }

  // A delayed request stays queued across changes to the listener and visibility owner.
  function request(next: boolean, delay = 0, current = panelOpen) {
    cancelRequest();
    if (delay === 0) {
      notify(next, current);
      return;
    }

    pending = setTimeout(() => {
      pending = undefined;
      notify(next, panelOpen);
    }, delay);
  }

  // Active range tooltips belong to the hidden upstream handle, so they skip these listeners.
  function connectInput(
    input: HTMLInputElement,
    anchorHover: ((hovered: boolean) => void) | undefined,
    root: HTMLDivElement | undefined
  ) {
    const events = createSliderTooltipEvents(
      input, () => anchor, readTriggerListeners, Boolean(anchorHover), hosts.refreshAfterOwnerUpdate
    );
    let connected = true;
    let touched = false;
    let hoveredAnchor = false;
    let pointerPoint: PopupPoint | undefined;
    let stopObservingHandle: (() => void) | undefined;
    let pendingMouseHover: boolean | undefined;

    function hover(point: PopupPoint | undefined, next: boolean) {
      const currentActions = next ? actions.show : actions.hide;
      if (touched || !currentActions.has('hover')) {
        return;
      }

      if (next) {
        anchorPoint = point;
      }
      request(next, getTooltipDelay(next ? enterDelay : leaveDelay));
    }

    function updateAnchorHover(waitForMouse = false) {
      if (!connected) {
        return;
      }

      const point = pointerPoint;
      const handle = anchor;
      const next = Boolean(point && handle && !input.disabled && sliderHandleContains(handle, point));
      if (next === hoveredAnchor) {
        return;
      }

      hoveredAnchor = next;
      hover(point, next);
      if (waitForMouse && delegated && tooltip?.onOpenChange) {
        pendingMouseHover = next;
      }
      else {
        pendingMouseHover = undefined;
        anchorHover?.(next);
      }
    }

    function finishMouseHover(event: MouseEvent) {
      const next = pendingMouseHover;
      if (next === undefined) {
        return;
      }

      // A compatibility mouse event can make its own request before the owner applies hover.
      pendingMouseHover = undefined;
      hover(getPopupEventPoint(event), next);
      anchorHover?.(next);
    }

    function moveAnchorPointer(event: PointerEvent) {
      if (event.pointerType === 'touch' || touched) {
        return;
      }

      pointerPoint = getPopupEventPoint(event);
      const root = input.parentElement;
      if (!stopObservingHandle && anchor && root) {
        stopObservingHandle = observeSliderHandle(anchor, root, () => updateAnchorHover());
      }
      updateAnchorHover(true);
    }

    function enterAnchorPointer(event: PointerEvent) {
      if (event.pointerType === 'touch') {
        // A tap supplies an alignment point for later focus without starting a visual hover.
        hover(getPopupEventPoint(event), true);
      }
      else {
        moveAnchorPointer(event);
      }
    }

    function leaveAnchorPointer(event: PointerEvent) {
      pointerPoint = undefined;
      stopObservingHandle?.();
      stopObservingHandle = undefined;
      updateAnchorHover(event.type === 'pointerleave' && event.pointerType !== 'touch');
    }

    function focus() {
      if (actions.show.has('focus')) request(true, getTooltipDelay(tooltip?.focusDelay, 0));
    }

    function blur(event: FocusEvent) {
      if (!input.isConnected) {
        return;
      }

      const related = event.relatedTarget;
      const settings = related === null ? renderedBlurRequest : readBlurRequest();
      if (!settings) {
        return;
      }
      if (related === null) {
        queueMicrotask(() => {
          if (connected && input.isConnected) {
            request(false, settings.delay, settings.current);
          }
        });
      }
      else {
        request(false, settings.delay, settings.current);
      }
    }

    function click(event: MouseEvent) {
      const show = actions.show.has('click');
      if (!delegated || !show && !clickToHide) {
        return;
      }
      if (visible && clickToHide) request(false);
      else if (!visible && show) {
        anchorPoint = getPopupEventPoint(event);
        request(true);
      }
      touched = false;
    }

    function contextMenu(event: MouseEvent) {
      if (!delegated || !actions.show.has('contextMenu')) {
        return;
      }
      event.preventDefault();
      if (visible && actions.hide.has('contextMenu')) request(false);
      else {
        anchorPoint = getPopupEventPoint(event);
        request(true);
      }
    }

    function touch() {
      if (!delegated || !actions.show.has('touch') && !actions.hide.has('touch')) {
        return;
      }
      touched = true;
      if (visible && actions.hide.has('touch')) request(false);
      else if (!visible && actions.show.has('touch')) request(true);
    }

    function trackMouse(event: MouseEvent) {
      const measured = event.isTrusted && !input.disabled && !touched ? hoveredAnchor : undefined;
      const notify = events.prepareTrackHover(event, measured);
      finishMouseHover(event);
      notify?.();
    }

    function handleMouse(event: MouseEvent, next: boolean) {
      const notify = events.prepareHover(event, next);
      hover(next ? getPopupEventPoint(event) : undefined, next);
      notify?.();
    }

    const capture = { capture: true };
    const disconnect = anchorHover ? [
      on(input, 'pointerenter', enterAnchorPointer, capture),
      on(input, 'pointermove', moveAnchorPointer, capture),
      on(input, 'pointerleave', leaveAnchorPointer, capture),
      on(input, 'pointercancel', leaveAnchorPointer, capture),
      on(input, 'mouseenter', trackMouse, capture),
      on(input, 'mousemove', trackMouse, capture),
      on(input, 'mouseleave', trackMouse, capture)
    ] : [
      on(input, 'pointerenter', event => hover(getPopupEventPoint(event), true), capture),
      on(input, 'mouseenter', event => handleMouse(event, true), capture),
      on(input, 'pointerleave', () => hover(undefined, false), capture),
      on(input, 'mouseleave', event => handleMouse(event, false), capture)
    ];
    const pressScope = root ?? input;
    disconnect.push(
      on(pressScope, 'pointerdown', events.rememberPress, capture),
      on(pressScope, 'pointercancel', events.cancelPress, capture),
      on(input, 'focus', events.forward<FocusEvent>(callback => callback.onFocus, focus), capture),
      on(input, 'blur', events.forward(callback => callback.onBlur, blur), capture),
      on(input, 'mousedown', events.forward(callback => callback.onMouseDown, undefined, events.fromPress),
        capture),
      on(input, 'click', events.forward(callback => callback.onClick, click, events.fromPress), capture),
      on(input, 'contextmenu', events.forward(callback => callback.onContextMenu, contextMenu,
        events.fromPress), capture),
      on(input, 'touchstart', events.forward(callback => callback.onTouchStart, touch, events.fromContact),
        { ...capture, passive: true })
    );

    return () => {
      connected = false;
      for (const dispose of disconnect) dispose();
      stopObservingHandle?.();
      cancelRequest();
      if ((hoveredAnchor || pendingMouseHover !== undefined) && input.isConnected) {
        anchorHover?.(false);
      }
    };
  }

  function hoverPopup(next: boolean) {
    const currentActions = next ? actions.show : actions.hide;
    if (currentActions.has('hover')) request(next, getTooltipDelay(next ? enterDelay : leaveDelay));
    onHoverChange?.(next);
  }

  function dismiss(reason: 'escape' | 'outside') {
    if (!delegated) {
      if (reason === 'escape') onDismiss();
      return;
    }
    if (reason === 'escape' || clickToHide || actions.hide.has('touch')) request(false);
  }
</script>

<TooltipPopup title={content} open={panelOpen} {contentAvailable}
  observeContainerInputs={hosts.observeInputs} registerContainerRefresh={hosts.register}
  {anchor} describe={formatterEnabled ? trigger : undefined} {trigger} {placement}
  {ownerClassName} alignPoint={tooltip?.alignPoint} {anchorPoint}
  outsideEvents={delegated ? 'mouse' : undefined} outsidePointerPress={isSliderRangeOutsidePress}
  arrow={options === false ? false : tooltip?.arrow}
  color={tooltip?.color} prefixCls={tooltip?.prefixCls} openClassName={tooltip?.openClassName}
  fresh={tooltip?.fresh} id={tooltip?.id} disabled={tooltip?.disabled}
  unique={tooltip?.unique} forceRender={tooltip?.forceRender} zIndex={tooltip?.zIndex}
  align={tooltip?.align} builtinPlacements={tooltip?.builtinPlacements}
  onPopupAlign={tooltip?.onPopupAlign} destroyOnHidden={tooltip?.destroyOnHidden}
  autoAdjustOverflow={tooltip?.autoAdjustOverflow}
  getPopupContainer={popupContainer}
  semanticProps={{ ...tooltip, title, open: panelOpen,
    placement, prefixCls: tooltipPrefix, trigger: tooltipTrigger,
    arrow: options === false ? false : tooltip?.arrow,
    mouseEnterDelay: enterDelay, mouseLeaveDelay: leaveDelay }}
  onViewportChange={clickToHide ? () => request(false) : undefined}
  onDismiss={dismiss} onHoverChange={hoverPopup} />
