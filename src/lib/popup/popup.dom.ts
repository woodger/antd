// Connects popovers to their anchors and handles positioning, visibility, and interactions.
// The stack belongs to the document. The connection identity protects retargeted surfaces.
import { on } from 'svelte/events';
import {
  getTooltipPosition,
  type TooltipPosition,
  type TooltipPositionContext,
  type TooltipRect,
  type TooltipSourcePlacement
} from '../tooltip/tooltip.engine';
import type { PopupFlipCache, PopupSourceAlign } from './popup-position.engine';
import { getPopupBoxScale, type PopupPoint } from './popup-geometry.dom';
import { isPopupMaskFor, popupConnections, retainPopupClickCapture } from './popup-ownership.dom';
import type { AdjustOverflow, TooltipPlacement } from '../tooltip/tooltip.types';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import {
  createOverlayPortalAlignment,
  type OverlayPortalOptions,
  type PopupMeasuredPosition
} from './overlay-portal-alignment.dom';

const openPopups = new WeakMap<Document, HTMLElement[]>();

/** Cleanup remains a called function; forceAlign uses the same position controller. */
export interface PopupConnection {
  (retainSurface?: boolean): void;
  forceAlign: () => void;
  /** After CSS, the motion returns the position to visibility notification. */
  align: () => void;
}

// Take into account the active node in ShadowRoot before the transition to the document.
export function getPopupActiveElement(element: Element) {
  const root = element.getRootNode() as Document | ShadowRoot;
  return root.activeElement ?? element.ownerDocument.activeElement;
}

/** Checks containment through the anchors of open popups and through shadow hosts. */
export function isPopupFocusWithin(scope: HTMLElement, target: EventTarget | null): boolean {
  let current = target instanceof Element ? target : null;
  const visited = new Set<Element>();
  while (current && !visited.has(current)) {
    if (scope === current || scope.contains(current)) return true;

    visited.add(current);
    const popup = current.closest<HTMLElement>('[popover]:popover-open');
    const owner = popup ? popupConnections.get(popup) : undefined;
    if (owner) {
      current = owner.anchor;
    }
    else {
      const root = current.getRootNode();
      current = root instanceof ShadowRoot ? root.host : null;
    }
  }

  return false;
}

/** Reports mouse leave across owned surfaces, optionally excluding touch compatibility events. */
export function watchPopupMouseLeave(
  surface: HTMLElement,
  root: Node,
  ownsTarget: (target: Node) => boolean,
  onLeave: (event: MouseEvent, origin: Node) => void,
  { ignoreTouch = false }: { ignoreTouch?: boolean } = {}
) {
  const document = surface.ownerDocument;
  const shadow = root instanceof ShadowRoot ? root : undefined;
  const targets = shadow ? [document, shadow] : [document];
  let touchPointer = false;
  const remove = targets.map(target => on(target, 'mouseout', leave));

  if (ignoreTouch) {
    const capture = { capture: true };
    for (const target of targets) {
      remove.push(on(target, 'pointerover', trackPointer, capture));
      remove.push(on(target, 'pointerout', trackPointer, capture));
    }
  }

  // A tap's compatibility mouseout follows its native pointer events.
  function trackPointer(event: Event) {
    if (event instanceof PointerEvent) {
      touchPointer = event.pointerType === 'touch';
    }
  }

  // The shadow listener observes local transitions before retargeting and owns their delivery.
  function leave(event: Event) {
    if (touchPointer || !(event instanceof MouseEvent)) {
      return;
    }

    const path = event.composedPath();
    if (event.currentTarget === document && shadow && path.includes(shadow)) {
      return;
    }

    const origin = path[0] ?? event.target;
    const destination = event.relatedTarget;
    if (!(origin instanceof Node) || !ownsTarget(origin)
      || destination instanceof Node && ownsTarget(destination)) {
      return;
    }

    onLeave(event, origin);
  }

  return () => {
    for (const dispose of remove) {
      dispose();
    }
  };
}

/** Reports departures from owned portals outside a surface's native pointerleave boundary. */
export function watchPortaledPopupLeave(surface: HTMLElement, root: Node, onLeave: () => void) {
  // The anchor chain determines ownership regardless of the portal's DOM location.
  function ownsTarget(target: Node) {
    return isPopupFocusWithin(surface, target);
  }

  // The surface handles native pointerleave for its own DOM descendants.
  function leavePortal(_event: MouseEvent, origin: Node) {
    if (!surface.contains(origin)) {
      onLeave();
    }
  }

  return watchPopupMouseLeave(surface, root, ownsTarget, leavePortal, { ignoreTouch: true });
}

/** Finds the nearest native surface that can suppress compatibility mouse events. */
function getNativePressSurface(target: EventTarget | null | undefined) {
  return target instanceof Element ? target.closest('[popover], [data-ant-slider-range]') : null;
}

type OutsideEventMode = 'pointer' | 'mouse' | 'mousedown';

/** A range consumes the mouse press before it reaches the window's bubble listeners. */
function canReplayNativePress(mode: OutsideEventMode, target: EventTarget | null) {
  return mode === 'mouse' || (mode === 'mousedown'
    && getNativePressSurface(target)?.hasAttribute('data-ant-tooltip') === true);
}

/** Restores outside requests when native range or tooltip handling consumes mousedown. */
export function isNativeOutsidePress(event: PointerEvent): boolean {
  if (!event.isTrusted) {
    return false;
  }

  const target = event.composedPath()[0];
  const surface = getNativePressSurface(target);
  const range = surface?.hasAttribute('data-ant-slider-range');
  if (!range && !surface?.hasAttribute('data-ant-tooltip')) {
    return false;
  }

  // A completed touch can emit click after native handling suppresses mousedown.
  if (event.pointerType === 'touch') {
    return event.type === 'click';
  }
  if (range && target instanceof HTMLInputElement && target.disabled) {
    return false;
  }

  return event.type === 'pointerdown' && event.isPrimary;
}

// Starts measurement and returns one handle for popup updates and cleanup.
export function connectPopup(popup: HTMLElement, anchor: Element, options: {
  trigger?: Element;
  placement: TooltipPlacement;
  autoAdjustOverflow: boolean | AdjustOverflow;
  sourcePlacement?: TooltipSourcePlacement;
  placementName?: string | null;
  sourceAlign?: PopupSourceAlign;
  builtinPlacements?: Readonly<Record<string, PopupSourceAlign>>;
  /** For a virtual anchor, the placement name is determined by the point of the panel itself. */
  alignPoint?: boolean;
  /** Changes positioning while retaining the real anchor for visibility and focus. */
  anchorPoint?: PopupPoint;
  onAlign?: (position: TooltipPosition) => void;
  onPlacement: (placement: TooltipPlacement, position: TooltipPosition) => void;
  onDismiss: (reason: 'escape' | 'outside', outsideTarget?: Node) => void;
  /** Allows a surface to decline dismissal for the current Escape event. */
  dismissOnEscape?: (event: KeyboardEvent) => boolean;
  mask?: boolean;
  maskClosable?: boolean;
  /** `mouse` uses capture and context menus. `mousedown` follows the window's bubble listener. */
  outsideEvents?: OutsideEventMode;
  /** Replaces a compatibility mousedown suppressed by the native press surface. */
  outsidePointerPress?: (event: PointerEvent) => boolean;
  /** Takes into account the associated surfaces taken from the DOM popup individual portal. */
  isRelatedTarget?: (target: Node) => boolean;
  onKeydown?: (event: KeyboardEvent) => void;
  preserveFocus?: boolean | ((event: PointerEvent) => boolean);
  maxWidth?: string | false;
  align?: 'left' | 'right' | 'top' | 'bottom';
  matchAnchorWidth?: boolean;
  anchorWidthVariable?: string;
  getAnchorWidth?: () => number | undefined;
  constrainWidth?: boolean;
  /** Samples two-axis sizing independently of the optional pointer anchor. */
  stretch?: {
    readonly measured: boolean;
    measure: (anchor: DOMRectReadOnly) => void;
    rescale: (scaleX: number, scaleY: number) => boolean;
  };
  gap?: number | (() => number | undefined);
  allowZeroSize?: boolean | (() => boolean);
  allowOffscreenAnchor?: boolean;
  /** Retains the last geometry of the painted surface during CSS transform. */
  pauseAlignment?: () => boolean;
  interactive?: boolean;
  measurePopup?: () => DOMRect;
  getPosition?: (anchor: DOMRect, popup: DOMRect, viewport: TooltipRect) => TooltipPosition | undefined;
  getAnchorRect?: (current: DOMRect, popup: DOMRect) => DOMRect;
  portalAlignment?: OverlayPortalOptions;
  applyPosition?: (position: TooltipPosition, projection?: InlineStyleLayer) => void;
  onVisibilityChange?: (visible: boolean) => void;
}): PopupConnection {
  const document = anchor.ownerDocument;
  // Rule 2: Popup connection is done only in browser lifecycle.
  const view = document.defaultView!;
  const owner = { anchor };
  popupConnections.set(popup, owner);
  const releasePopupClick = retainPopupClickCapture(popup);
  const portal = options.portalAlignment && options.applyPosition
    ? createOverlayPortalAlignment(popup, options.portalAlignment, options.applyPosition)
    : undefined;
  let frame = 0;
  let shown = false;
  let disposed = false;
  let alignmentRevision = 0;
  let lastPosition = '';
  let lastAlignment = '';
  let flips: PopupFlipCache | undefined;
  let stretchScaleX = 1;
  let rangeTouch: { press: PointerEvent; origin: Element; surface: Element } | undefined;
  const stretch = options.stretch;
  let lastAnchorSize: Pick<DOMRectReadOnly, 'width' | 'height'> | undefined;

  // rc-trigger stretches to the physical anchor width converted to the portal's CSS plane.
  function applyAnchorWidth(width: number, match?: boolean, variable?: string) {
    const value = `${width / stretchScaleX}px`;
    if (match && popup.style.minWidth !== value) {
      popup.style.minWidth = value;
    }
    if (variable && popup.style.getPropertyValue(variable) !== value) {
      popup.style.setProperty(variable, value);
    }
  }

  /** Retains a stretch sample only from opening or a size change of the actual trigger. */
  function measureStretch(rect: DOMRectReadOnly) {
    if (!stretch || lastAnchorSize?.width === rect.width && lastAnchorSize.height === rect.height) {
      return;
    }

    lastAnchorSize = { width: rect.width, height: rect.height };
    stretch.measure(rect);
  }

  /** Reads the normal popup plane when the layout has no separate portal projection. */
  function rescaleStretch(layout: PopupMeasuredPosition) {
    if (!stretch?.measured) return false;

    const scale = layout.scaleX !== undefined && layout.scaleY !== undefined ? layout
      : getPopupBoxScale(layout.bounds, view.getComputedStyle(popup));
    const { scaleX = 1, scaleY = 1 } = scale;
    return stretch.rescale(validScale(scaleX), validScale(scaleY));
  }

  /** Keeps temporary zero or degenerate boxes from producing an invalid inline value. */
  function validScale(value: number) {
    return Number.isFinite(value) && value > 0 ? value : 1;
  }

  // Removes the popup from the interaction stack before notification and hiding.
  function hide() {
    const stack = openPopups.get(document);
    const index = stack?.indexOf(popup) ?? -1;

    if (stack && index !== -1) {
      stack.splice(index, 1);
    }
    if (shown)
      options.onVisibilityChange?.(false);
    if (popup.matches(':popover-open'))
      popup.hidePopover();
    popup.hidden = true;
    shown = false;
    rangeTouch = undefined;
    lastAnchorSize = undefined;
  }

  // Verifies the availability of anchor, measures the popup and publishes the changed position.
  function update(manual = false) {
    if (disposed) return;

    const interactive = options.interactive !== false;
    if (!interactive) lastAnchorSize = undefined;
    if (shown && options.pauseAlignment?.()) {
      if (stretch && interactive && anchor.isConnected) measureStretch(anchor.getBoundingClientRect());
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const visual = view.visualViewport;
    const viewport = {
      x: visual?.offsetLeft ?? 0,
      y: visual?.offsetTop ?? 0,
      width: visual?.width ?? view.innerWidth,
      height: visual?.height ?? view.innerHeight
    };
    const modal = getPopupActiveElement(popup)?.closest('dialog:modal')
      ?? document.querySelector('dialog:modal');
    // Пустое авторское содержимое может оставаться якорем открытой подсказки.
    const zeroAllowed = typeof options.allowZeroSize === 'function'
      ? options.allowZeroSize()
      : options.allowZeroSize ?? anchor.hasAttribute('data-ant-popup-zero-size');
    const horizontalVisible = zeroAllowed && rect.width === 0
      ? rect.left >= viewport.x && rect.left <= viewport.x + viewport.width
      : rect.right > viewport.x && rect.left < viewport.x + viewport.width;
    const verticalVisible = zeroAllowed && rect.height === 0
      ? rect.top >= viewport.y && rect.top <= viewport.y + viewport.height
      : rect.bottom > viewport.y && rect.top < viewport.y + viewport.height;
    const visible = anchor.isConnected
      && !anchor.closest('[inert]')
      && anchor.getClientRects().length
      && (zeroAllowed || rect.width && rect.height)
      && (options.allowOffscreenAnchor || horizontalVisible && verticalVisible)
      && (!modal || modal.contains(anchor) || popup.contains(modal));

    if (!visible) {
      hide();
      return;
    }

    // A portal may be detached until the new host is resolved after the owner's event handlers.
    if (!popup.isConnected) return;

    if (options.maxWidth !== false) {
      popup.style.maxWidth = `min(${options.maxWidth
        ?? 'var(--ant-tooltip-max-width)'}, ${Math.max(
          0,
          viewport.width - 16
        )}px)`;
    }
    const { matchAnchorWidth, anchorWidthVariable } = options;
    let stretchWidth: number | undefined;
    if (matchAnchorWidth || anchorWidthVariable) {
      const anchorWidth = options.getAnchorWidth?.() ?? rect.width;
      stretchWidth = options.constrainWidth === false ? anchorWidth
        : Math.min(anchorWidth, Math.max(0, viewport.width - 16));
      applyAnchorWidth(stretchWidth, matchAnchorWidth, anchorWidthVariable);
    }
    if (interactive) measureStretch(rect);
    popup.hidden = false;

    if (!popup.matches(':popover-open')) {
      popup.showPopover();
    }
    const stack = openPopups.get(document) ?? [];
    const index = stack.indexOf(popup);
    if (options.interactive === false && index !== -1) {
      stack.splice(index, 1);
    }
    else if (options.interactive !== false && index === -1) stack.push(popup);
    openPopups.set(document, stack);

    const bounds = options.measurePopup?.() ?? popup.getBoundingClientRect();
    const point = options.anchorPoint;
    const positionRect = point
      ? DOMRect.fromRect(point) : options.getAnchorRect?.(rect, bounds) ?? rect;
    let layout = resolvePosition(positionRect, bounds, viewport);
    const scaleX = layout.scaleX ?? 1;
    if (stretchWidth !== undefined && stretchScaleX !== scaleX) {
      // The corrected minimum width can change the box before the first visible alignment.
      stretchScaleX = scaleX;
      applyAnchorWidth(stretchWidth, matchAnchorWidth, anchorWidthVariable);
      const resized = options.measurePopup?.() ?? popup.getBoundingClientRect();
      layout = resolvePosition(positionRect, resized, viewport);
    }
    if (interactive && rescaleStretch(layout)) {
      const resized = options.measurePopup?.() ?? popup.getBoundingClientRect();
      layout = resolvePosition(positionRect, resized, viewport);
    }

    const { position } = layout;
    flips = position.flips;
    if (disposed) {
      return;
    }
    const signature = `${position
      .left}:${position
        .top}:${position
          .arrowX}:${position
            .arrowY}:${position
              .placement}:${JSON.stringify(position.sourceAlign)}:${position.alignedPlacement}`;

    const onAlign = options.onAlign;
    if (onAlign) {
      const geometry = `${signature}:${rect.x}:${rect.y}:${rect.width}:${rect.height}`
        + `:${layout.bounds.width}:${layout.bounds.height}`;
      if (manual || geometry !== lastAlignment) {
        onAlign(position);
        if (disposed) {
          return;
        }
        lastAlignment = geometry;
      }
    }
    if (portal) {
      portal.applyPosition(position, layout.projection);
    }
    else {
      options.applyPosition?.(position);
    }
    if (signature !== lastPosition) {
      if (!options.applyPosition) {
        popup.style.left = `${position.left}px`;
        popup.style.top = `${position.top}px`;
        popup.style.setProperty('--arrow-x', `${position.arrowX}px`);
        popup.style.setProperty('--arrow-y', `${position.arrowY}px`);
      }
      options.onPlacement(position.placement, position);
      lastPosition = signature;
    }
    const wasShown = shown;
    shown = true;
    if (!wasShown)
      options.onVisibilityChange?.(true);
  }

  // A custom portal can constrain the surface before the ordinary viewport solver runs.
  function resolvePosition(
    anchor: DOMRect,
    bounds: DOMRect,
    viewport: TooltipRect
  ): PopupMeasuredPosition {
    const { placement, autoAdjustOverflow, align } = options;
    const gap = typeof options.gap === 'function' ? options.gap() : options.gap;
    const root = document.documentElement;
    const context: TooltipPositionContext = {
      flips,
      source: options.sourcePlacement,
      placementName: options.placementName,
      align: options.sourceAlign,
      builtinPlacements: options.builtinPlacements,
      alignPoint: options.alignPoint,
      scrollRegion: {
        x: -root.scrollLeft,
        y: -root.scrollTop,
        width: Math.max(root.scrollWidth, bounds.width),
        height: Math.max(root.scrollHeight, bounds.height)
      }
    };
    const measured = portal?.getPosition(
      anchor,
      bounds,
      viewport,
      { placement, autoAdjustOverflow, align, gap },
      context,
      getNativePosition
    );
    if (measured) return measured;

    return { position: getNativePosition(bounds), bounds };

    // The unprojected box also feeds the owner solver after a live transform is removed.
    function getNativePosition(nativeBounds: DOMRect) {
      const custom = options.getPosition?.(anchor, nativeBounds, viewport);
      return custom ?? getTooltipPosition(
        anchor, nativeBounds, viewport, placement, autoAdjustOverflow, align, gap, context
      );
    }
  }

  // Measures each frame, including movements anchor without changing dimensions.
  function tick() {
    update();
    if (!disposed)
      frame = view.requestAnimationFrame(tick);
  }

  // Combines manual measurement queries into a single microtask.
  function forceAlign() {
    const scheduledRevision = ++alignmentRevision;
    Promise.resolve().then(() => {
      if (scheduledRevision === alignmentRevision) update(true);
    });
  }

  // Reads an up-to-date stack at every check, including after callbacks.
  function isTopInteractivePopup() {
    if (!shown || options.interactive === false || anchor.closest('[inert]')) {
      return false;
    }

    const stack = openPopups.get(document);
    const top = stack?.findLast(element => !element.inert);
    return top === popup;
  }

  // Upper available popup handles Escape keys and closures.
  function handleKeydown(event: KeyboardEvent) {
    const dialog = getPopupActiveElement(popup)?.closest('dialog[open]');
    // The nested native dialog gets its keys before containing its popup.
    if (dialog && popup.contains(dialog) && !dialog.contains(anchor)) {
      return;
    }

    const current = isTopInteractivePopup();
    if (current && !event.defaultPrevented && event.key !== 'Escape')
      options.onKeydown?.(event);
    if (isTopInteractivePopup()
      && event.key === 'Escape'
      && !event.defaultPrevented
      && (options.dismissOnEscape?.(event) ?? true)) {
      event.preventDefault();
      event.stopPropagation();
      options.onDismiss('escape');
    }
  }

  // Considers popup and their Shadow DOM hosts to be part of a single interaction surface.
  function handleOutside(target: EventTarget | null) {
    if (options.mask && options.maskClosable === false) {
      return;
    }

    const popupRoot = popup.getRootNode();
    const trigger = options.trigger ?? anchor;
    const triggerRoot = trigger.getRootNode();
    const maskPress = options.mask && target instanceof Element && isPopupMaskFor(target, popup);

    if (shown
      && options.interactive !== false
      && !popup.inert
      && !anchor.closest('[inert]')
      && target instanceof Node
      && !popup.contains(target)
      && !('host' in popupRoot && popupRoot.host === target)
      && (maskPress || !trigger.contains(target))
      && !('host' in triggerRoot && triggerRoot.host === target)
      && !options.isRelatedTarget?.(target)) {
      options.onDismiss('outside', target);
    }
  }

  // The default outside is the pointerdown, including touch and pen.
  function handlePointerdown(event: PointerEvent) {
    const target = event.composedPath()[0] ?? event.target;
    const mode = options.outsideEvents ?? 'pointer';
    const replay = options.outsidePointerPress;
    if (shown && mode === 'mouse' && replay) {
      rememberRangeTouch(event, target);
    }
    if (mode === 'pointer'
      || (replay && canReplayNativePress(mode, target) && replay.call(options, event))) {
      handleOutside(target);
    }
  }

  /** Retains the first hit because a range contact can move a thumb under the pointer. */
  function rememberRangeTouch(event: PointerEvent, target: EventTarget | null) {
    if (!event.isTrusted || !event.isPrimary) return;

    rangeTouch = undefined;
    if (event.pointerType !== 'touch' || !(target instanceof Element)) return;

    const surface = getNativePressSurface(target);
    if (surface?.hasAttribute('data-ant-slider-range')) {
      rangeTouch = { press: event, origin: target, surface };
    }
  }

  /** Releases the contact on completion or cancellation. */
  function clearRangeTouch(event: PointerEvent) {
    if (rangeTouch?.press.pointerId === event.pointerId) rangeTouch = undefined;
  }

  // Mode uses mouse events and a context menu.
  function handleMousedown(event: MouseEvent) {
    if (options.outsideEvents === 'mouse') {
      handleOutside(event.composedPath()[0] ?? event.target);
    }
  }

  /** Honors stopped mousedown and the boundary of a target detached during dispatch. */
  function handleBubblingMousedown(event: MouseEvent) {
    if (options.outsideEvents !== 'mousedown') return;

    const path = event.composedPath();
    const trigger = options.trigger ?? anchor;
    if (path.includes(trigger) || path.includes(popup)) return;

    handleOutside(path[0] ?? event.target);
  }

  // A focus-preserving popup can suppress mousedown and still receive a completed touch click.
  function handleOutsideClick(event: PointerEvent) {
    const touch = rangeTouch;
    clearRangeTouch(event);
    if (!shown) return;

    const target = event.composedPath()[0] ?? event.target;
    const mode = options.outsideEvents ?? 'pointer';
    if (!canReplayNativePress(mode, target) || !options.outsidePointerPress?.(event)) {
      return;
    }

    const surface = getNativePressSurface(target);
    if (!surface?.hasAttribute('data-ant-slider-range')) {
      handleOutside(target);
    }
    else if (touch?.press.pointerId === event.pointerId && touch.press.defaultPrevented
      && touch.surface === surface && surface.contains(touch.origin)) {
      handleOutside(touch.origin);
    }
  }

  // Allows the editor to save focus when clicking in popup.
  function preserveFocus(event: PointerEvent) {
    if (typeof options.preserveFocus !== 'function' || options.preserveFocus(event))
      event.preventDefault();
  }

  // While the surface is open, tracks anchor movement without a resize, including slider thumb movement.
  tick();
  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('pointerdown', handlePointerdown, true);
  view.addEventListener('mousedown', handleMousedown, true);
  view.addEventListener('contextmenu', handleMousedown, true);
  if ('outsideEvents' in options) {
    view.addEventListener('mousedown', handleBubblingMousedown);
  }
  if ('outsidePointerPress' in options) {
    view.addEventListener('click', handleOutsideClick, true);
    document.addEventListener('pointercancel', clearRangeTouch, true);
  }
  if (options.preserveFocus !== false)
    popup.addEventListener('pointerdown', preserveFocus);

  return Object.assign(disconnect, { forceAlign, align: update });

  // Removes listeners immediately. With retarget may postpone the release of DOM-surface.
  function disconnect(retainSurface = false) {
    disposed = true;
    rangeTouch = undefined;
    view.cancelAnimationFrame(frame);
    document.removeEventListener('keydown', handleKeydown);
    document.removeEventListener('pointerdown', handlePointerdown, true);
    view.removeEventListener('mousedown', handleMousedown, true);
    view.removeEventListener('contextmenu', handleMousedown, true);
    view.removeEventListener('mousedown', handleBubblingMousedown);
    view.removeEventListener('click', handleOutsideClick, true);
    document.removeEventListener('pointercancel', clearRangeTouch, true);
    popup.removeEventListener('pointerdown', preserveFocus);
    releasePopupClick();
    // The surface remains open if a new owner has already joined it.
    const release = () => {
      if (popupConnections.get(popup) !== owner) {
        return;
      }
      popupConnections.delete(popup);
      hide();
      portal?.clearProjection();
    };
    // Retargeting within one flush can temporarily unregister the trigger.
    if (retainSurface) {
      queueMicrotask(release);
    }
    else {
      release();
    }
  }
}
