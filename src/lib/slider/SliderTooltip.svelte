<script lang="ts">
  // Slider owns visibility. The tooltip adapts input actions, tracks a pointer point per handle,
  // and shares popup motion and geometry with standalone Tooltip.
  import { onDestroy } from 'svelte';
  import { on } from 'svelte/events';
  import { useConfig } from '../config-provider/config-context';
  import { getPopupEventPoint, type PopupPoint } from '../popup/popup-geometry.dom';
  import { getTooltipActions, getTooltipDelay, hasTooltipContent } from '../tooltip/tooltip.engine';
  import type { SliderTooltipConfig, TooltipContent, TooltipPlacement } from '../tooltip/tooltip.types';
  import TooltipPopup from '../tooltip/TooltipPopup.svelte';

  let {
    options,
    anchor,
    trigger,
    ownerClassName,
    title,
    requestTitle = title,
    open,
    placement,
    listenToInput = false,
    onDismiss,
    onHoverChange
  }: {
    options?: SliderTooltipConfig | false;
    anchor?: HTMLDivElement;
    trigger?: HTMLInputElement;
    ownerClassName: string;
    title: TooltipContent;
    requestTitle?: TooltipContent;
    open: boolean;
    placement: TooltipPlacement;
    listenToInput?: boolean;
    onDismiss: () => void;
    onHoverChange?: (hovered: boolean) => void;
  } = $props();

  const config = useConfig();
  const tooltip = $derived(options === false ? undefined : options);
  // Upstream Slider supplies the provider as the primary Tooltip getter.
  const popupContainer = $derived(tooltip?.getPopupContainer || config.getPopupContainer);
  const tooltipTrigger = $derived(tooltip?.trigger ?? config.tooltip?.trigger ?? 'hover');
  const actions = $derived(getTooltipActions(tooltipTrigger, tooltip?.showAction, tooltip?.hideAction));
  const enterDelay = $derived(tooltip?.mouseEnterDelay ?? config.tooltip?.mouseEnterDelay ?? 0.1);
  const leaveDelay = $derived(tooltip?.mouseLeaveDelay ?? config.tooltip?.mouseLeaveDelay ?? 0.1);
  const clickToHide = $derived(actions.hide.has('click') || actions.hide.has('contextMenu'));
  const delegated = $derived(tooltip?.onOpenChange !== undefined || tooltip?.trigger !== undefined
    || tooltip?.showAction !== undefined || tooltip?.hideAction !== undefined);
  const visible = $derived(open && !tooltip?.disabled);
  let anchorPoint = $state.raw<PopupPoint>();
  let lastInput: HTMLInputElement | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let active = true;

  $effect(() => {
    const input = trigger;
    const withActions = delegated;
    if (input !== lastInput) {
      lastInput = input;
      anchorPoint = undefined;
    }
    if (!input || !listenToInput) {
      return;
    }
    return connectInput(input, withActions);
  });

  onDestroy(() => {
    active = false;
    cancelRequest();
  });

  function cancelRequest() {
    if (pending !== undefined) clearTimeout(pending);
    pending = undefined;
  }

  function notify(next: boolean, current: boolean) {
    if (!active || !trigger?.isConnected || next === current || !hasTooltipContent(requestTitle)) {
      return;
    }
    const callback = tooltip?.onOpenChange;
    callback?.(next);
  }

  // Tooltip actions ask the owner for changes. Delayed requests compare at delivery time.
  function request(next: boolean, delay = 0, current = open) {
    cancelRequest();
    if (!tooltip?.onOpenChange) {
      return;
    }
    if (delay === 0) {
      notify(next, current);
      return;
    }

    pending = setTimeout(() => {
      pending = undefined;
      notify(next, open);
    }, delay);
  }

  // Active range tooltips belong to the hidden upstream handle, so they skip these listeners.
  function connectInput(input: HTMLInputElement, withActions: boolean) {
    let connected = true;
    let touched = false;

    function hover(event: MouseEvent, next: boolean) {
      const currentActions = next ? actions.show : actions.hide;
      if (touched || !currentActions.has('hover')) {
        return;
      }

      if (next) {
        anchorPoint = getPopupEventPoint(event);
      }
      request(next, getTooltipDelay(next ? enterDelay : leaveDelay));
    }

    function focus() {
      if (actions.show.has('focus')) request(true, getTooltipDelay(tooltip?.focusDelay, 0));
    }

    function blur(event: FocusEvent) {
      if (!input.isConnected || !actions.hide.has('focus')) {
        return;
      }
      const current = open;
      const delay = getTooltipDelay(tooltip?.blurDelay, 0);
      if (event.relatedTarget) {
        request(false, delay, current);
      }
      else {
        // A native blur also fires when the focused input is removed.
        queueMicrotask(() => {
          if (connected && input.isConnected) request(false, delay, current);
        });
      }
    }

    function click(event: MouseEvent) {
      const show = actions.show.has('click');
      if (!show && !clickToHide) {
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
      if (!actions.show.has('contextMenu')) {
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
      if (!actions.show.has('touch') && !actions.hide.has('touch')) {
        return;
      }
      touched = true;
      if (visible && actions.hide.has('touch')) request(false);
      else if (!visible && actions.show.has('touch')) request(true);
    }

    const capture = { capture: true };
    const disconnect = [on(input, 'pointerenter', event => hover(event, true), capture)];
    if (withActions) {
      disconnect.push(
        on(input, 'mouseenter', event => hover(event, true), capture),
        on(input, 'pointerleave', event => hover(event, false), capture),
        on(input, 'mouseleave', event => hover(event, false), capture),
        on(input, 'focus', focus, capture),
        on(input, 'blur', blur, capture),
        on(input, 'click', click, capture),
        on(input, 'contextmenu', contextMenu, capture),
        on(input, 'touchstart', touch, { ...capture, passive: true })
      );
    }

    return () => {
      connected = false;
      for (const dispose of disconnect) dispose();
      cancelRequest();
    };
  }

  function hoverPopup(next: boolean) {
    const currentActions = next ? actions.show : actions.hide;
    if (currentActions.has('hover')) request(next, getTooltipDelay(next ? enterDelay : leaveDelay));
    onHoverChange?.(next);
  }

  function dismiss(reason: 'escape' | 'outside') {
    if (!delegated) {
      onDismiss();
      return;
    }
    if (reason === 'escape' || clickToHide || actions.hide.has('touch')) request(false);
  }
</script>

<TooltipPopup {title} {open} {anchor} describe={trigger} {trigger} {placement}
  {ownerClassName} alignPoint={tooltip?.alignPoint} {anchorPoint}
  arrow={options === false ? false : tooltip?.arrow}
  color={tooltip?.color} prefixCls={tooltip?.prefixCls} openClassName={tooltip?.openClassName}
  fresh={tooltip?.fresh} id={tooltip?.id} disabled={tooltip?.disabled}
  unique={tooltip?.unique} forceRender={tooltip?.forceRender} zIndex={tooltip?.zIndex}
  align={tooltip?.align} builtinPlacements={tooltip?.builtinPlacements}
  onPopupAlign={tooltip?.onPopupAlign} destroyOnHidden={tooltip?.destroyOnHidden}
  autoAdjustOverflow={tooltip?.autoAdjustOverflow}
  getPopupContainer={popupContainer}
  semanticProps={{ ...tooltip, title, open, placement, trigger: tooltipTrigger,
    arrow: options === false ? false : tooltip?.arrow,
    mouseEnterDelay: enterDelay, mouseLeaveDelay: leaveDelay }}
  onViewportChange={clickToHide ? () => request(false) : undefined}
  onDismiss={dismiss} onHoverChange={hoverPopup} />
