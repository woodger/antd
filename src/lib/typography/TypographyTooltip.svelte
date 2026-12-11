<script lang="ts">
  import { untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { getPopupEventPoint, type PopupPoint } from '../popup/popup-geometry.dom';
  import { usePopupTriggerEvents } from '../popup/popup-trigger-events.model.svelte';
  import { isContentRenderer } from '../render-content.engine';
  import {
    canDismissTooltipOnOutsidePress, getTooltipDelay, getTooltipOutsidePressEvents,
    resolveTooltipActions
  } from '../tooltip/tooltip.engine';
  import { hasTooltipSemanticCallbacks, prepareTooltipSemantics } from '../tooltip/tooltip-semantic.engine';
  import NoCompactStyle from '../space/NoCompactStyle.svelte';
  import TooltipPopup from '../tooltip/TooltipPopup.svelte';
  import type { TypographyContent as Content } from './typography.types';
  import type { TooltipContent, TooltipProps, TooltipTrigger } from '../tooltip/tooltip.types';
  import type { ContentRenderer } from '../types';

  let { target, title, enabled, options = {} }: {
    target?: HTMLElement;
    title?: Content | ContentRenderer;
    enabled?: boolean;
    options?: Omit<TooltipProps, 'children' | 'title'>;
  } = $props();

  const config = useConfig();
  const triggerEvents = usePopupTriggerEvents(() => target, () => options, false);
  const designTokens = useDesignTokenContext();
  const runtimeStyles = useRuntimeStyles();
  let contentSource = $derived(title === 0 ? title : options.overlay || title);
  let resolvedTitle = $derived(isContentRenderer(contentSource)
    ? contentSource.render() : toTooltipContent(contentSource));
  let resolvedTrigger = $derived<TooltipTrigger | readonly TooltipTrigger[]>(
    options.trigger || config.tooltip?.trigger || 'hover'
  );
  let enterDelay = $derived(options.mouseEnterDelay ?? config.tooltip?.mouseEnterDelay ?? 0.1);
  let leaveDelay = $derived(options.mouseLeaveDelay ?? config.tooltip?.mouseLeaveDelay ?? 0.1);
  const { actions, direct: directAction, overrides: actionOverrides } = $derived(
    resolveTooltipActions(resolvedTrigger, options)
  );
  const outsideEvents = $derived(getTooltipOutsidePressEvents(actions.hide, actionOverrides));
  const clickToHide = $derived(actions.hide.has('click') || actions.hide.has('contextMenu'));
  // Typography defaults to hover. Configured focus uses independent Trigger actions.
  let sourceTouch = $derived(actionOverrides || Boolean(config.tooltip) || supports('focus'));
  let sourceTrigger = $derived(sourceTouch || resolvedTrigger.length === 0
    || supports('click') || supports('contextMenu'));
  const controlledOpen = $derived(options.open);
  let lastControlledOpen = untrack(() => controlledOpen);
  let innerOpen = $state(untrack(() => options.defaultOpen ?? false));
  const rawOpen = $derived(controlledOpen ?? innerOpen);
  let anchorPoint = $state.raw<PopupPoint>();
  let available = $derived(isContentRenderer(contentSource)
    || Boolean(resolvedTitle) || resolvedTitle === 0);
  let visible = $derived(enabled !== false && available && rawOpen);
  let mounted = $state(false);
  let refreshContainer: (() => void) | undefined;
  const authoredTitle = $derived(isContentRenderer(title) || isTooltipContent(title)
    ? title : toTooltipContent(title));
  const semanticProps = $derived({
    ...options,
    ...(enabled === undefined ? {} : { disabled: !enabled }),
    title: authoredTitle,
    trigger: resolvedTrigger,
    mouseEnterDelay: enterDelay,
    mouseLeaveDelay: leaveDelay
  });
  const preparedSemantics = $derived(hasTooltipSemanticCallbacks(options, config.tooltip)
    ? prepareTooltipSemantics(semanticProps, config, designTokens.state.token) : undefined);
  // Prepare the producer and semantic slots before any popup DOM, including during SSR.
  let panel = $derived({ mounted, title: resolvedTitle, semantics: preparedSemantics });

  $effect.pre(() => {
    const next = controlledOpen;
    if (next === lastControlledOpen) {
      return;
    }

    // Retain content prepared from the open fallback without showing it during release.
    if (next === undefined && untrack(() => visible)) {
      mounted = true;
    }
    innerOpen = next ?? false;
    lastControlledOpen = next;
  });

  $effect(() => {
    if (visible || options.forceRender && available) mounted = true;
  });

  $effect(() => {
    const element = target;
    if (!element) {
      return;
    }
    return untrack(() => connect(element));
  });

  let dismiss: (reason?: 'escape' | 'outside') => void = () => {};

  // Keep authored values intact when they already fit the Tooltip content type.
  function isTooltipContent(value: Content): value is TooltipContent {
    return Array.isArray(value) ? value.every(isTooltipContent) : typeof value !== 'bigint';
  }

  // Typography also has bigint children. Tooltip takes their string representation.
  function toTooltipContent(value: Content): TooltipContent {
    if (typeof value === 'object' && value !== null) {
      return value.map(toTooltipContent);
    }
    return typeof value === 'bigint' ? String(value) : value;
  }

  function supports(trigger: TooltipTrigger) {
    return typeof resolvedTrigger === 'string'
      ? resolvedTrigger === trigger : resolvedTrigger.includes(trigger);
  }

  /** Учитывает внутреннее состояние запроса при управляемом open. */
  function observeContainerInputs() {
    void innerOpen;
  }

  /** Привязывает обновление контейнера ко времени жизни текущей панели. */
  function registerContainerRefresh(refresh: () => void) {
    refreshContainer = refresh;
    return () => {
      if (refreshContainer === refresh) refreshContainer = undefined;
    };
  }

  /** Планирует сверку контейнера после обработки запроса владельцем. */
  function publishOpen(next: boolean) {
    try {
      refreshContainer?.();
    }
    finally {
      innerOpen = next;
      options.onOpenChange?.(next);
    }
  }

  function connect(element: HTMLElement) {
    anchorPoint = undefined;
    let hovered = false;
    let focused = false;
    let popupHovered = false;
    let clicked = false;
    let dismissed = false;
    let touched = false;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function inPopup(node: EventTarget | null) {
      const view = element.ownerDocument.defaultView!;
      if (!(node instanceof view.Node)) {
        return false;
      }

      const source = node instanceof view.Element ? node : node.parentElement;
      const popup = source?.closest('[data-ant-tooltip]');
      return Boolean(popup && element.contains(popup));
    }

    function cancelPending() {
      clearTimeout(timer);
      timer = undefined;
    }

    function wanted() {
      return !dismissed && (clicked || hovered && supports('hover')
        || focused && supports('focus') || popupHovered);
    }

    function request(next: boolean, delay = 0) {
      cancelPending();
      // Removing overrides does not cancel an upstream action already in progress.
      const independentActions = actionOverrides;
      const apply = () => {
        timer = undefined;
        if (!active || !element.isConnected || target !== element) {
          return;
        }
        // As in rc-trigger, when text does not truncate, the popup stays hidden and raw onOpenChange still applies.
        if (!available
          || !independentActions && !actionOverrides && next && !wanted()
          || next === rawOpen) {
          return;
        }

        publishOpen(next);
      };
      if (delay !== 0) {
        timer = setTimeout(apply, delay);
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

    function handleLeave() {
      if (sourceTouch && touched) {
        return;
      }

      hovered = false;
      if (sourceTrigger ? actions.hide.has('hover') : !wanted())
        request(false, getTooltipDelay(leaveDelay));
    }

    function handleFocus(event: FocusEvent) {
      if (!active || !element.isConnected) {
        return;
      }
      if (sourceTrigger && inPopup(event.target)) {
        return;
      }

      focused = true;
      dismissed = false;
      if (actions.show.has('focus')) request(true, (options.focusDelay ?? 0) * 1000);
    }

    function handleBlur(event: FocusEvent) {
      if (!active || !element.isConnected) {
        return;
      }

      function closeIfOutside() {
        if (!active || !element.isConnected) {
          return;
        }
        if (sourceTrigger && inPopup(event.target)) {
          return;
        }
        const Node = element.ownerDocument.defaultView!.Node;
        if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)
          && (!sourceTrigger || !inPopup(event.relatedTarget))) {
          return;
        }

        focused = false;
        if (sourceTrigger ? actions.hide.has('focus') : !wanted()) {
          request(false, (options.blurDelay ?? 0) * 1000);
        }
      }
      // Removing focused DOM can fire blur before parent props are cleaned up.
      if (event.relatedTarget === null) {
        queueMicrotask(closeIfOutside);
      }
      else {
        closeIfOutside();
      }
    }

    dismiss = reason => {
      if (reason === 'outside'
        && !canDismissTooltipOnOutsidePress(actions.hide, options.mask || actionOverrides)) {
        return;
      }

      dismissed = true;
      clicked = false;
      request(false);
    };

    function showByClick(event?: MouseEvent) {
      if (event) anchorPoint = getPopupEventPoint(event);
      dismissed = false;
      clicked = !directAction;
      request(true);
      // The open callback can remove ellipsis or unmount the text during this event.
      if (active && !visible) {
        clicked = false;
      }
    }

    function handleClick(event: MouseEvent) {
      const show = actions.show.has('click');
      if (inPopup(event.target) || event.defaultPrevented && !actionOverrides
        || !show && !clickToHide) {
        return;
      }

      if (visible && clickToHide) {
        dismiss();
      }
      else if (!visible && show) showByClick(event);
      if (active && sourceTouch) {
        touched = false;
      }
    }

    function handleContextMenu(event: MouseEvent) {
      if (inPopup(event.target) || !actions.show.has('contextMenu') || !available) {
        return;
      }

      event.preventDefault();
      if (visible && actions.hide.has('contextMenu')) {
        dismiss();
      }
      else {
        showByClick(event);
      }
    }

    function handleTouchStart(event: TouchEvent) {
      if (inPopup(event.target) || !sourceTouch
        || !actions.show.has('touch') && !actions.hide.has('touch')) {
        return;
      }

      touched = true;
      if (visible && actions.hide.has('touch')) {
        dismiss();
      }
      else if (!visible && actions.show.has('touch')) showByClick();
    }

    hoverPopup = value => {
      if (!active || !element.isConnected) {
        return;
      }

      if (actionOverrides) {
        if (value) {
          if (actions.show.has('hover') && visible) request(true, getTooltipDelay(enterDelay));
        }
        else if (actions.hide.has('hover')) request(false, getTooltipDelay(leaveDelay));
        return;
      }
      if (sourceTrigger && !supports('hover')) {
        return;
      }

      popupHovered = value;
      if (value) {
        cancelPending();
      }
      else if (sourceTrigger ? supports('hover') : !wanted())
        request(false, getTooltipDelay(leaveDelay));
    };
    const focus = triggerEvents.forward(handleFocus);
    const blur = triggerEvents.forward(handleBlur);
    const click = triggerEvents.forward(handleClick);
    const contextMenu = triggerEvents.forward(handleContextMenu);
    const touchStart = triggerEvents.forward(handleTouchStart);
    const { deliver } = triggerEvents;

    element.addEventListener('pointerenter', handleEnter);
    element.addEventListener('pointerleave', handleLeave);
    element.addEventListener('focusin', focus);
    element.addEventListener('focusout', blur);
    element.addEventListener('click', click);
    element.addEventListener('contextmenu', contextMenu);
    element.addEventListener('touchstart', touchStart);
    element.addEventListener('mouseover', deliver);
    element.addEventListener('mouseout', deliver);
    element.addEventListener('mousedown', deliver);
    return () => {
      active = false;
      cancelPending();
      element.removeEventListener('pointerenter', handleEnter);
      element.removeEventListener('pointerleave', handleLeave);
      element.removeEventListener('focusin', focus);
      element.removeEventListener('focusout', blur);
      element.removeEventListener('click', click);
      element.removeEventListener('contextmenu', contextMenu);
      element.removeEventListener('touchstart', touchStart);
      element.removeEventListener('mouseover', deliver);
      element.removeEventListener('mouseout', deliver);
      element.removeEventListener('mousedown', deliver);
    };
  }
  let hoverPopup: (value: boolean) => void = () => {};
</script>

{#if panel.mounted}
  <NoCompactStyle>
    <TooltipPopup title={panel.title} contentAvailable={available} {runtimeStyles}
      {observeContainerInputs} {registerContainerRefresh}
      sourcePortalGeometry open={visible} anchor={target} describe={target} trigger={target}
      {anchorPoint} onViewportChange={clickToHide ? () => dismiss() : undefined}
      color={options.color} prefixCls={options.prefixCls} openClassName={options.openClassName}
      {semanticProps} preparedSemantics={panel.semantics}
      placement={options.placement} arrow={options.arrow} autoAdjustOverflow={options.autoAdjustOverflow}
      {outsideEvents}
      getPopupContainer={options.getPopupContainer}
      onDismiss={reason => dismiss(reason)} onHoverChange={value => hoverPopup(value)} />
  </NoCompactStyle>
{/if}
