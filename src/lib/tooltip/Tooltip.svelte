<script module lang="ts">
  import { getContext, setContext } from 'svelte';
  import type { TooltipProps } from './tooltip.types';

  type TooltipDescriptionTarget = (anchor: Element) => Element | null;

  interface TooltipAnchor {
    element: () => HTMLElement | undefined;
    enabled: () => boolean;
    connectClick: (handler: (event: MouseEvent) => void) => () => void;
    connectDescription?: (id: string) => () => void;
    descriptionTarget?: TooltipDescriptionTarget;
    /** Uses standalone trigger defaults and open prop handling without adding a wrapper. */
    standalone?: boolean;
    /** Clears the owner's local visibility after a suppressed opening request. */
    clearLocalOpen?: () => void;
    /** Mounts retained content while an owner releases to closed local state. */
    prepareHiddenPopup?: boolean;
    /** Supplies authored values when the anchor owner passes effective visibility or content. */
    getSemanticProps?: () => Pick<TooltipProps, 'open' | 'overlay'>;
  }

  type TooltipAnchorContext = TooltipAnchor | { descriptionTarget: TooltipDescriptionTarget };

  const anchorKey = Symbol('tooltip-anchor');

  /** Sets an existing anchor or chooses the described control inside a wrapped trigger. */
  export function provideTooltipAnchor(anchor: TooltipAnchorContext) {
    setContext(anchorKey, anchor);
  }
</script>

<script lang="ts">
  // Coordinates Tooltip opening delays with trigger events. The popup receives the accepted
  // visibility state.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { useConfig } from '../config-provider/config-context';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { isContentRenderer } from '../render-content.engine';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { createPopupOpenState } from '../popup/popup-open.model.svelte';
  import { hasPopupBodyOverride } from '../popup/popup-surface.engine';
  import { usePopupTriggerEvents } from '../popup/popup-trigger-events.model.svelte';
  import { getPopupEventPoint, type PopupPoint } from '../popup/popup-geometry.dom';
  import {
    canDismissTooltipOnOutsidePress,
    getTooltipContent,
    getTooltipDelay,
    getTooltipOutsidePressEvents,
    hasTooltipContent,
    resolveTooltipActions
  } from './tooltip.engine';
  import { hasTooltipSemanticCallbacks, prepareTooltipSemantics } from './tooltip-semantic.engine';
  import type { TooltipRef, TooltipTrigger } from './tooltip.types';
  import TooltipPopup from './TooltipPopup.svelte';

  let {
    ref = $bindable<TooltipRef | undefined>(),
    open = $bindable<boolean | undefined>(),
    open: providedOpen,
    ...props
  }: TooltipProps & { ref?: TooltipRef } = $props();
  let {
    title,
    overlay,
    children,
    defaultOpen = false,
    onOpenChange,
    placement = 'top',
    arrow,
    autoAdjustOverflow = true,
    trigger,
    mouseEnterDelay,
    mouseLeaveDelay,
    getPopupContainer,
    class: className = '',
    style
  } = $derived(props);

  const config = useConfig();
  const designTokens = useDesignTokenContext();
  const runtimeStyles = useRuntimeStyles();
  const layer = useZIndex('container', () => props.zIndex);
  provideZIndex(() => layer.contextZIndex);
  const anchorContext = getContext<TooltipAnchorContext | undefined>(anchorKey);
  const external = anchorContext && 'element' in anchorContext ? anchorContext : undefined;
  const descriptionTarget = anchorContext?.descriptionTarget;
  if (anchorContext) {
    // A Tooltip inside custom content gets its own trigger.
    setContext(anchorKey, undefined);
  }
  const standalone = !external || external.standalone === true;
  const sourceEvents = $derived(!standalone || Boolean(config.tooltip));
  // Upstream configuration uses hover. Without it, the existing native hover and focus behavior stays in use.
  let resolvedTrigger = $derived<TooltipTrigger | readonly TooltipTrigger[]>(
    trigger || config.tooltip?.trigger || (sourceEvents ? 'hover' : ['hover', 'focus'])
  );
  let enterDelay = $derived(mouseEnterDelay ?? config.tooltip?.mouseEnterDelay ?? 0.1);
  let leaveDelay = $derived(mouseLeaveDelay ?? config.tooltip?.mouseLeaveDelay ?? 0.1);
  const { actions, direct: directAction, overrides: actionOverrides } = $derived(
    resolveTooltipActions(resolvedTrigger, props)
  );
  const outsideEvents = $derived(getTooltipOutsidePressEvents(actions.hide, actionOverrides));
  const clickToHide = $derived(actions.hide.has('click') || actions.hide.has('contextMenu'));
  // A local focus trigger uses independent actions. The native default combines hover and focus.
  const localFocus = $derived(Boolean(trigger) && supports('focus'));
  const sourceTouch = $derived(actionOverrides || sourceEvents || localFocus);
  const sourceTrigger = $derived(sourceTouch || resolvedTrigger.length === 0
    || supports('click') || supports('contextMenu'));
  const authoredProps = $derived(external?.getSemanticProps?.());
  // An attached tooltip can receive effective visibility even when its owner left open unset.
  const authoredOpen = $derived(
    authoredProps && Object.hasOwn(authoredProps, 'open') ? authoredProps.open : providedOpen
  );
  const openState = createPopupOpenState(() => providedOpen, untrack(() => defaultOpen));
  const rawOpen = $derived(openState.value);
  const clearLocalOpen = standalone ? () => openState.setLocal(false) : external?.clearLocalOpen;
  let wrapper = $state<HTMLSpanElement>();
  let childAnchor = $state<Element>();
  let host = $derived(external ? external.element() : wrapper);
  let anchor = $derived(external ? host : childAnchor);
  // При первом монтаже портал получает триггер до обновления наблюдателя.
  const portalAnchor = $derived(external || anchor?.isConnected
    ? anchor : wrapper?.firstElementChild ?? wrapper);
  const triggerEvents = usePopupTriggerEvents(
    () => external && !external.enabled() ? undefined : host, () => props, !external
  );
  const handleTriggerClick = triggerEvents.forward(handleClick);
  const handleTriggerContextMenu = triggerEvents.forward(handleContextMenu);
  const handleTriggerTouch = triggerEvents.forward(handleTouchStart);
  const handleTriggerFocusIn = triggerEvents.forward(handleFocus);
  const handleTriggerFocusOut = triggerEvents.forward(handleBlur);
  let popupController = $state<{
    getPopupElement: () => HTMLSpanElement | undefined;
    forceAlign: () => void;
    notifyContainerOwner: (callback: () => void, includeRetained?: boolean) => void;
  }>();
  let pending: ReturnType<typeof setTimeout> | undefined;
  let hovered = false;
  let focused = false;
  let popupHovered = false;
  let clicked = false;
  let anchorPoint = $state.raw<PopupPoint>();
  let dismissed = false;
  let touched = false;
  let active = true;
  let contentSource = $derived(getTooltipContent(title, overlay));
  let content = $derived(isContentRenderer(contentSource)
    ? contentSource.render() : contentSource);
  let available = $derived(hasTooltipContent(contentSource));
  const popupAvailable = $derived(
    available || authoredOpen !== undefined && hasPopupBodyOverride(props)
  );
  let visible = $derived(!props.disabled && popupAvailable && rawOpen);
  const describe = $derived.by(() => {
    const element = anchor;
    if (!element || ((external || descriptionTarget) && !visible)) {
      return undefined;
    }

    if (descriptionTarget) {
      return descriptionTarget(element) ?? undefined;
    }

    return external?.connectDescription ?? element;
  });
  let popupVisited = $state(false);
  const semanticProps = $derived({
    ...props,
    open: providedOpen,
    ...authoredProps,
    trigger: resolvedTrigger,
    mouseEnterDelay: enterDelay,
    mouseLeaveDelay: leaveDelay
  });
  const preparedSemantics = $derived(external && hasTooltipSemanticCallbacks(props, config.tooltip)
    ? prepareTooltipSemantics(semanticProps, config, designTokens.state.token) : undefined);
  const popupContent = $derived.by(() => {
    // Prepare external content and slots even when the owner keeps its popup unmounted.
    const title = content;
    const semantics = preparedSemantics;
    const shouldMount = standalone || props.forceRender || visible || popupVisited;
    return shouldMount ? { title, semantics } : undefined;
  });

  $effect.pre(() => {
    if (external && (visible || props.forceRender || available && external.prepareHiddenPopup)) {
      popupVisited = true;
    }
  });

  onMount(() => {
    ref = {
      get nativeElement() { return anchor; },
      get popupElement() { return popupController?.getPopupElement(); },
      forceAlign: () => untrack(() => popupController?.forceAlign())
    };

    return () => { ref = undefined; };
  });

  $effect(() => {
    const element = wrapper;

    if (!element) {
      return;
    }

    function update() {
      childAnchor = element!.firstElementChild ?? element;
    }

    update();
    const observer = new MutationObserver(update);
    observer.observe(element, { childList: true });

    return () => observer.disconnect();
  });

  $effect(() => {
    const element = external?.element();
    if (!external || !element || !external.enabled()) {
      return;
    }

    const disconnect = [
      on(element, 'pointerenter', handleEnter),
      on(element, 'pointerleave', handleLeave),
      on(element, 'focusin', handleTriggerFocusIn),
      on(element, 'focusout', triggerEvents.forward(event => handleBlur(event, element))),
      external.connectClick(triggerEvents.forward(handleClick, element)),
      on(element, 'contextmenu', handleTriggerContextMenu),
      on(element, 'touchstart', handleTriggerTouch),
      on(element, 'mouseover', triggerEvents.deliver),
      on(element, 'mouseout', triggerEvents.deliver),
      on(element, 'mousedown', triggerEvents.deliver)
    ];

    return () => {
      for (const dispose of disconnect) dispose();
      cancelPending();
      hovered = false;
      focused = false;
      popupHovered = false;
      clicked = false;
      dismissed = false;
      touched = false;
    };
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

  function supports(kind: TooltipTrigger) {
    return typeof resolvedTrigger === 'string'
      ? resolvedTrigger === kind : resolvedTrigger.includes(kind);
  }

  function wanted() {
    return !dismissed
      && (clicked
        || hovered
        && supports('hover')
        || focused
        && supports('focus')
        || popupHovered);
  }

  /** Сверяет контейнер после обновления разметки из привязки или обработчика видимости. */
  function publishOpen(next: boolean) {
    const notifyOpen = onOpenChange;

    function publish() {
      // Some composite anchors supply effective visibility from their own state.
      if (standalone) {
        openState.setLocal(next);
        open = next;
      }
      notifyOpen?.(next);
    }

    const popup = popupController;
    if (!popup) publish();
    else popup.notifyContainerOwner(publish, next);
  }

  function request(next: boolean, delay = 0) {
    cancelPending();
    const target = anchor;
    // Removing overrides does not cancel an upstream action already in progress.
    const independentActions = actionOverrides;

    function apply() {
      pending = undefined;

      if (!active
        || !target?.isConnected
        || target !== anchor
        || !independentActions && !actionOverrides && next
        && !wanted()) {
        return;
      }

      if (!available) {
        // A trigger that tries to open without content clears stored local visibility.
        if (next && authoredOpen === undefined && rawOpen) {
          clearLocalOpen?.();
        }
        return;
      }

      if (next !== rawOpen) {
        publishOpen(next);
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

  function handleFocus() {
    focused = true;
    dismissed = false;
    if (actions.show.has('focus'))
      request(true, (props.focusDelay ?? 0) * 1000);
  }

  function handleBlur(event: FocusEvent, target = childAnchor) {
    function closeIfOutside() {
      if (!active || !target?.isConnected || target !== anchor) {
        return;
      }
      if (event.relatedTarget instanceof Node && host?.contains(event.relatedTarget)) {
        return;
      }

      focused = false;
      if (sourceTrigger ? actions.hide.has('focus') : !wanted()) {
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

  function handlePopupHover(next: boolean) {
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

  function showByClick(event?: MouseEvent) {
    if (anchor?.matches(':disabled, [aria-disabled="true"]')) {
      return;
    }

    if (event) anchorPoint = getPopupEventPoint(event);
    dismissed = false;
    // The native hover and focus fallback remembers openings by click.
    clicked = !directAction;
    request(true);
    // onOpenChange can remove the trigger before request returns.
    if (active && !visible) {
      clicked = false;
    }
  }

  function handleClick(event: MouseEvent) {
    const show = actions.show.has('click');
    if (event.defaultPrevented && !actionOverrides || !show && !clickToHide) {
      return;
    }

    if (visible && clickToHide) {
      dismiss();
    }
    else if (!visible && show) {
      showByClick(event);
    }
    if (active && sourceTouch) {
      touched = false;
    }
  }

  function handleContextMenu(event: MouseEvent) {
    if (!actions.show.has('contextMenu')) {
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

  function handleTouchStart() {
    if (!sourceTouch || !actions.show.has('touch') && !actions.hide.has('touch')) {
      return;
    }

    touched = true;
    if (visible && actions.hide.has('touch')) {
      dismiss();
    }
    else if (!visible && actions.show.has('touch')) showByClick();
  }

  function dismiss(reason?: 'escape' | 'outside') {
    if (reason === 'outside'
      && !canDismissTooltipOnOutsidePress(actions.hide, props.mask || actionOverrides)) {
      return;
    }

    dismissed = true;
    clicked = false;
    request(false);
  }
</script>

<style>
  .ant-tooltip-trigger {
    display: inline-block;
    max-width: 100%;
    vertical-align: middle;
  }
</style>

{#if !external}<span bind:this={wrapper} role="presentation"
  class={['ant-tooltip-trigger', className]} {style}
  onpointerenter={handleEnter} onpointerleave={handleLeave}
  onmouseover={triggerEvents.deliver} onmouseout={triggerEvents.deliver}
  onmousedown={triggerEvents.deliver} onfocusin={handleTriggerFocusIn} onfocusout={handleTriggerFocusOut}
  onclick={handleTriggerClick} oncontextmenu={handleTriggerContextMenu} ontouchstart={handleTriggerTouch}
>{@render children()}</span>{/if}{#if popupContent}<TooltipPopup bind:this={popupController}
  observeContainerInputs={() => { void openState.localOpen; }}
  title={popupContent.title} contentAvailable={popupAvailable} color={props.color} {portalAnchor}
  prefixCls={props.prefixCls} open={visible} {anchor} {describe} trigger={host}
  {placement} {arrow} {autoAdjustOverflow} {getPopupContainer}
  {anchorPoint} onViewportChange={clickToHide ? dismiss : undefined}
  sourceAnchor={Boolean(external)}
  {outsideEvents}
  zIndexLayer={layer}
  {runtimeStyles}
  {semanticProps} preparedSemantics={popupContent.semantics}
  onDismiss={dismiss} onHoverChange={handlePopupHover} />{/if}
