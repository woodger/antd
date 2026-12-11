// Connects the picker panel's position, dismissal and focus to its portal. A live panel stays
// in the native top layer, and changed alignment props take effect at the measurement boundary.
import { on } from 'svelte/events';
import type { DatePickerPopupAlign, DatePickerProps } from './date-picker.types';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import { connectPopup, isNativeOutsidePress, isPopupFocusWithin } from '../popup/popup.dom';
import type { PopupCssMotionState } from '../popup/popup-css-motion.dom';
import { clipPopupArea, getPopupScrollers, readPopupCSSZoom } from '../popup/popup-geometry.dom';
import { getPopupPlacement, getPopupPosition, type PopupSurfaceGeometry } from '../popup/popup-position.engine';
import {
  getTooltipPosition, getTooltipViewportInsets, type TooltipPosition, type TooltipRect
} from '../tooltip/tooltip.engine';
import {
  createPickerPopupPortal, pickerPopupAnchorWidth, pickerPopupDocumentScroll, pickerPopupViewportWidth
} from './picker-popup-portal.dom';

type Placement = NonNullable<DatePickerProps['placement']>;
type AlignmentProps = Pick<DatePickerProps, 'popupAlign' | 'builtinPlacements'> & {
  placement: Placement;
};
type ConnectionOptions = Pick<Parameters<typeof connectPopup>[2],
  'onDismiss' | 'onVisibilityChange' | 'interactive'> & {
  preserveFocus: (event: MouseEvent) => boolean;
  onOwnedFocus: () => void;
  onOwnedBlur: (event: FocusEvent) => void;
  onPlacement: (placement: string | undefined) => void;
  applyPosition: (position: TooltipPosition, projection?: InlineStyleLayer) => void;
  getMotion: () => PopupCssMotionState;
  getSlide: () => 'up' | 'down' | undefined;
  canProject: () => boolean;
  releaseProjectionForMotion: () => boolean;
  getTarget: () => HTMLElement | ShadowRoot | undefined;
  getAuthoredStyle: () => string | undefined;
};

type Projection = Exclude<InlineStyleLayer, string | undefined>;
type ProjectedPopup = NonNullable<ReturnType<ReturnType<typeof createPickerPopupPortal>>>;
type AlignmentResult = ReturnType<typeof getPopupPosition>;

// rc-picker 1.12.2 PickerTrigger, MIT, vendor/LICENSE.rc-picker.
const defaultPlacements: Record<Placement, DatePickerPopupAlign> = {
  bottomLeft: { points: ['tl', 'bl'], offset: [0, 4], overflow: { adjustX: 1, adjustY: 1 } },
  bottomRight: { points: ['tr', 'br'], offset: [0, 4], overflow: { adjustX: 1, adjustY: 1 } },
  topLeft: { points: ['bl', 'tl'], offset: [0, -4], overflow: { adjustX: 0, adjustY: 1 } },
  topRight: { points: ['br', 'tr'], offset: [0, -4], overflow: { adjustX: 0, adjustY: 1 } }
};

interface PickerAlignment {
  placement: Placement;
  align: DatePickerPopupAlign;
  fitViewport: boolean;
}

/** Saves the parameters of the last measurement, including variable arrays Svelte props. */
function readAlignment(
  props: AlignmentProps,
  placements: Readonly<Record<string, DatePickerPopupAlign>>
): PickerAlignment {
  const { placement, popupAlign, builtinPlacements } = props;
  const align = { ...placements[placement], ...popupAlign };
  const { points, offset, targetOffset, overflow } = align;

  return {
    placement,
    align: {
      ...align,
      points: points && [...points],
      offset: offset && [...offset],
      targetOffset: targetOffset && [...targetOffset],
      overflow: overflow && { ...overflow }
    },
    fitViewport: popupAlign === undefined && builtinPlacements === undefined
  };
}

/** Leaves a standard panel reachable when the original flip sends it outside the window. */
function fitPickerViewport(
  reference: DOMRect, bounds: DOMRect, viewport: TooltipRect, placement: Placement, zoom = 1
): TooltipPosition {
  const horizontal = placement.endsWith('Right') ? 'right' : 'left';
  const vertical = placement.startsWith('top') ? 'top' : 'bottom';
  const result = getTooltipPosition(reference, bounds, viewport, vertical, true, horizontal, 4);
  const aligned = `${result.placement === 'top' ? 'top' : 'bottom'}${horizontal === 'right'
    ? 'Right' : 'Left'}` as const;

  return {
    ...result,
    left: Math.floor(result.left) / zoom,
    top: Math.floor(result.top) / zoom,
    arrowX: result.arrowX / zoom,
    arrowY: result.arrowY / zoom,
    sourceAlign: defaultPlacements[aligned]
  };
}

/** A scrollable popup with vertical adjustment can move below the top of the document. */
function fitPickerDocumentTop(top: number, measured: PickerAlignment) {
  const { adjustY, shiftY } = measured.align.overflow ?? {};
  return measured.fitViewport || adjustY || shiftY ? Math.max(0, top) : top;
}

/** Intersects both Source positioning regions with the popup's scroll ancestors. */
function readPickerAreas(
  popup: PopupSurfaceGeometry['popup'],
  viewport: TooltipRect,
  documentElement: HTMLElement,
  scrollers: readonly HTMLElement[]
) {
  const visible = clipPopupArea({
    left: viewport.x,
    top: viewport.y,
    right: viewport.x + viewport.width,
    bottom: viewport.y + viewport.height
  }, scrollers);
  const { scrollLeft, scrollTop, scrollWidth, scrollHeight } = documentElement;
  const scroll = clipPopupArea({
    left: -scrollLeft,
    top: -scrollTop,
    right: Math.max(scrollWidth, popup.width) - scrollLeft,
    bottom: Math.max(scrollHeight, popup.height) - scrollTop
  }, scrollers);

  return { visible, scroll };
}

/** Delivers the measured points separately from the caller's current placement class map. */
function positionedPicker(
  result: AlignmentResult,
  insets: { left: number; top: number; },
  placement: Placement
): TooltipPosition {
  return {
    left: insets.left, top: insets.top, placement,
    arrowX: result.arrowX, arrowY: result.arrowY,
    sourceAlign: result.align, flips: result.flips
  };
}

/** The standard viewport fallback leaves explicit alignments in the caller's chosen region. */
function needsViewportFit(
  alignment: PickerAlignment,
  box: PopupSurfaceGeometry['popup'],
  viewport: TooltipRect
) {
  const { left, top, width, height } = box;
  return alignment.fitViewport && (left < viewport.x || top < viewport.y
    || left + width > viewport.x + viewport.width || top + height > viewport.y + viewport.height);
}

/** The selector, panel and the panel's owned portals share a focus boundary. */
export function isPickerFocusWithin(
  root: HTMLElement | undefined, popup: HTMLElement | undefined, target: EventTarget | null
) {
  if (!(target instanceof Node)) return false;

  const inside = root?.contains(target) || popup?.contains(target);
  return Boolean(inside || popup && isPopupFocusWithin(popup, target));
}

/** Preserves editor focus while letting native mousedown reach neighboring fields. */
function connectPickerFocus(
  popup: HTMLElement, anchor: HTMLElement,
  options: Pick<ConnectionOptions, 'preserveFocus' | 'interactive' | 'onOwnedFocus' | 'onOwnedBlur'>
) {
  const document = popup.ownerDocument;
  const root = popup.getRootNode();
  const shadow = root instanceof ShadowRoot ? root : undefined;
  const capture = { capture: true };
  const targets = shadow ? [document, shadow] : [document];
  const remove = targets.flatMap(target => [
    on(target, 'focusin', trackOwnedFocus, capture),
    on(target, 'focusout', trackOwnedFocus, capture)
  ]);
  remove.push(on(popup, 'mousedown', preserveEditorFocus, capture));

  /** The panel's authored inputs can still take focus by mouse or touch. */
  function preserveEditorFocus(event: MouseEvent) {
    if (options.preserveFocus(event)) event.preventDefault();
  }

  /** Native handlers on the selector and panel already receive local focus events. */
  function trackOwnedFocus(event: Event) {
    if (!(event instanceof FocusEvent) || options.interactive === false) return;

    const path = event.composedPath();
    if (path.includes(popup) || path.includes(anchor)) return;
    // A focus move within a shadow root can stay there after relatedTarget retargeting.
    if (shadow && event.currentTarget === document && path.includes(shadow)) return;
    if (!isPopupFocusWithin(popup, path[0] ?? event.target)) return;

    if (event.type === 'focusin') {
      options.onOwnedFocus();
    }
    else {
      options.onOwnedBlur(event);
    }
  }

  return () => {
    for (const dispose of remove) dispose();
  };
}

/** Connects a single surface, saving refs, focus, and flip history when updating props. */
export function connectPickerPopup(
  popup: HTMLElement,
  anchor: HTMLElement,
  props: () => AlignmentProps,
  options: ConnectionOptions
) {
  const { body, documentElement, defaultView } = popup.ownerDocument;
  let parent: ParentNode | null | undefined;
  let popupScrollers: HTMLElement[] = [];
  let scrollTargets = new Set<EventTarget>();
  let needsMeasurement = true;
  let previousSizeKey = '';
  let previousOriginKey = '';
  let previousAlignKey: string | undefined;
  let alignment: PickerAlignment | undefined;
  let position: TooltipPosition | undefined;
  let projection: Projection | undefined;
  let scrollInDocument = false;
  const measurePortal = createPickerPopupPortal(
    popup, options.getTarget, options.getAuthoredStyle, options.canProject
  );

  /** The following dimension reads actual props after scroll or resize. */
  function invalidateAlignment() {
    needsMeasurement = true;
  }

  /** Carries scroll listeners when changing DOM-container panel. */
  function watchScrollers() {
    scrollTargets.forEach(target => target.removeEventListener('scroll', invalidateAlignment));
    const target = options.getTarget() ?? body;
    popupScrollers = getPopupScrollers(popup, 'host' in target ? null : target);
    scrollTargets = new Set([...getPopupScrollers(anchor), ...popupScrollers]);
    if (defaultView) scrollTargets.add(defaultView);
    for (const target of scrollTargets) {
      target.addEventListener('scroll', invalidateAlignment, { passive: true });
    }
    parent = popup.parentNode;
    invalidateAlignment();
  }

  /** A body portal can extend the page when the panel exceeds the window height. */
  function usesDocumentPortal() {
    const target = options.getTarget();
    return !target || target === body || target === documentElement;
  }

  /** A fixed popover adds no scrollable area. Use the document only if the surface can. */
  function setDocumentScroll(enabled: boolean, fixed?: boolean) {
    const previous = scrollInDocument;
    popup.toggleAttribute(pickerPopupDocumentScroll, enabled);
    scrollInDocument = enabled && (fixed === undefined
      ? defaultView?.getComputedStyle(popup).position === 'absolute' : !fixed);

    return previous !== scrollInDocument;
  }

  /** Resolves the active plane and preserves its last measured geometry during CSS motion. */
  function measure(reference: DOMRect, bounds: DOMRect, viewport: TooltipRect) {
    if (parent !== popup.parentNode) {
      watchScrollers();
    }

    const current = props();
    const placements = current.builtinPlacements ?? defaultPlacements;
    const frame = options.getMotion();
    const paintedMotion = !frame.renderReady || frame.running && frame.step !== 'prepare';
    const releaseProjection = projection && frame.running && options.releaseProjectionForMotion();
    if (!position || releaseProjection || !paintedMotion && options.interactive !== false) {
      let projected = measurePortal(reference.width, alignInPortal);
      if (projected) {
        const tall = usesDocumentPortal() && (projected.plane?.bounds.height ?? 0) > viewport.height;
        if (popup.hasAttribute(pickerPopupDocumentScroll) !== tall) {
          popup.toggleAttribute(pickerPopupDocumentScroll, tall);
          // The probe reads the native fixed or absolute mode from the same attribute.
          projected = measurePortal(reference.width, alignInPortal) ?? projected;
        }
        const changedMode = setDocumentScroll(tall, projected.plane?.fixed);
        measureProjected(reference, viewport, current.placement, projected, changedMode);
      }
      else {
        measureViewport(reference, bounds, viewport, current, placements);
      }
    }

    if (!position) return;
    return {
      ...position,
      alignedPlacement: getPopupPlacement(placements, position.sourceAlign ?? {})
    };

    /** Uses the portal's physical bounds and offsets while preserving the measured align props. */
    function alignInPortal(surface: PopupSurfaceGeometry) {
      const { measured } = readMeasuredAlignment(reference, surface, viewport, current, placements);
      return solve(reference, surface, viewport, measured);
    }
  }

  /** Applies the measured portal plane, holding its document position while the reader scrolls. */
  function measureProjected(
    reference: DOMRect, viewport: TooltipRect, placement: Placement,
    { plane, zoom }: ProjectedPopup, changedMode: boolean
  ) {
    const measured = alignment;
    if (!plane || !measured) {
      previousOriginKey = '';
      projection = undefined;
      position = {
        ...position,
        left: -documentElement.clientWidth * 10,
        top: -documentElement.clientHeight * 10,
        placement,
        arrowX: 0,
        arrowY: 0
      };
      return;
    }

    const { bounds, alignment: result } = plane;
    if (scrollInDocument) {
      const { scrollX = 0, scrollY = 0 } = defaultView ?? {};
      const originKey = documentPositionKey(reference, viewport, measured, scrollX, scrollY);
      if (!changedMode && position && projection && previousOriginKey === originKey) {
        return;
      }

      const top = bounds.top + scrollY;
      const alignedTop = fitPickerDocumentTop(top, measured);
      projection = moveProjection(plane.projection, 0, (alignedTop - top) / zoom);
      position = positionedPicker(result, { left: bounds.left + scrollX, top: alignedTop }, placement);
      previousOriginKey = originKey;
      return;
    }

    previousOriginKey = '';
    projection = plane.projection;
    if (needsViewportFit(measured, bounds, viewport)) {
      position = fitPickerViewport(reference, bounds, viewport, measured.placement);
      const x = (position.left - bounds.left) / zoom;
      const y = (position.top - bounds.top) / zoom;
      projection = moveProjection(projection, x, y);
    }
    else {
      position = positionedPicker(result, bounds, measured.placement);
    }
  }

  /** Offsets a projected panel in the live top layer's CSS units. */
  function moveProjection(layer: Projection, x: number, y: number): Projection {
    return x || y ? [...layer, ['translate', `${x}px ${y}px`, 'important']] : layer;
  }

  /** Identifies a document alignment independently of page scrolling. */
  function documentPositionKey(
    reference: DOMRect, viewport: TooltipRect, measured: PickerAlignment, scrollX: number, scrollY: number
  ) {
    return [
      reference.x + scrollX, reference.y + scrollY, viewport.x, viewport.y,
      previousSizeKey, JSON.stringify(measured)
    ].join(':');
  }

  /** Saves configuration only when the trigger or panel reaches a Source measurement boundary. */
  function readMeasuredAlignment(
    reference: DOMRect,
    geometry: PopupSurfaceGeometry,
    viewport: TooltipRect,
    current: AlignmentProps,
    placements: Readonly<Record<string, DatePickerPopupAlign>>
  ) {
    const alignKey = JSON.stringify(current.popupAlign);
    const sizeKey = [
      reference.width, reference.height, geometry.popup.width, geometry.popup.height,
      geometry.scaleX, geometry.scaleY, viewport.width, viewport.height
    ].join(':');
    const unnamedAlignChanged = alignKey !== previousAlignKey && !placements[current.placement];
    const refresh = needsMeasurement || sizeKey !== previousSizeKey
      || current.placement !== alignment?.placement || unnamedAlignChanged;

    if (!alignment || refresh) {
      alignment = readAlignment(current, placements);
      needsMeasurement = false;
    }
    previousSizeKey = sizeKey;
    previousAlignKey = alignKey;

    return { measured: alignment, refresh };
  }

  /** Resolves the requested Source insets using the popup's measured coordinate plane. */
  function solve(
    reference: DOMRect,
    surface: PopupSurfaceGeometry,
    viewport: TooltipRect,
    measured: PickerAlignment
  ) {
    const areas = readPickerAreas(surface.popup, viewport, documentElement, popupScrollers);
    return getPopupPosition({
      target: reference,
      ...surface,
      ...areas,
      align: measured.align,
      placements: defaultPlacements,
      flips: position?.flips
    });
  }

  /** Restores native bounds before reading a panel that no longer uses the portal projection. */
  function measureViewport(
    reference: DOMRect,
    bounds: DOMRect,
    viewport: TooltipRect,
    current: AlignmentProps,
    placements: Readonly<Record<string, DatePickerPopupAlign>>
  ) {
    const hadProjection = Boolean(projection);
    if (projection && position) {
      projection = undefined;
      options.applyPosition(position);
    }
    const zoom = defaultView
      ? readPopupCSSZoom(popup, defaultView.getComputedStyle(popup), defaultView) : 1;
    const widthChanged = setViewportWidth(reference.width, viewport.width, zoom);
    const viewportBox = hadProjection || widthChanged ? popup.getBoundingClientRect() : bounds;
    const modeChanged = setDocumentScroll(usesDocumentPortal() && viewportBox.height > viewport.height);
    const box = modeChanged ? popup.getBoundingClientRect() : viewportBox;
    const geometry = {
      popup: { left: 0, top: 0, width: box.width, height: box.height },
      mirror: { right: viewport.x + viewport.width, bottom: viewport.y + viewport.height },
      scaleX: zoom,
      scaleY: zoom
    };
    const { measured, refresh } = readMeasuredAlignment(reference, geometry, viewport, current, placements);
    const { scrollX = 0, scrollY = 0 } = defaultView ?? {};
    // Scrolling to reach the panel must keep its chosen side and document position.
    const originKey = scrollInDocument
      ? documentPositionKey(reference, viewport, measured, scrollX, scrollY)
      : [reference.x, reference.y, viewport.x, viewport.y].join(':');
    const refreshViewport = refresh && !scrollInDocument;
    if (!position || refreshViewport || modeChanged || originKey !== previousOriginKey) {
      const result = solve(reference, geometry, viewport, measured);
      const insets = getTooltipViewportInsets(result, geometry);
      if (scrollInDocument) {
        const top = fitPickerDocumentTop(insets.top + scrollY, measured);
        position = positionedPicker(result, {
          left: (insets.left + scrollX) / zoom, top: top / zoom
        }, measured.placement);
      }
      else {
        position = needsViewportFit(measured, { ...geometry.popup, ...insets }, viewport)
          ? fitPickerViewport(reference, box, viewport, measured.placement, zoom)
          : positionedPicker(result, {
            left: insets.left / zoom, top: insets.top / zoom
          }, measured.placement);
      }
    }
    previousOriginKey = originKey;
  }

  /** Converts available and requested widths to the fixed popover's CSS units. */
  function setViewportWidth(anchorWidth: number, viewportWidth: number, zoom: number) {
    const available = Math.max(0, viewportWidth - 16);
    const minWidth = `${Math.min(anchorWidth, available) / zoom}px`;
    const maxWidth = zoom === 1 ? `min(100vw, ${available}px)` : `${available / zoom}px`;
    const changedMin = popup.style.getPropertyValue(pickerPopupAnchorWidth) !== minWidth;
    const changedMax = popup.style.getPropertyValue(pickerPopupViewportWidth) !== maxWidth;
    if (changedMin) popup.style.setProperty(pickerPopupAnchorWidth, minWidth);
    if (changedMax) popup.style.setProperty(pickerPopupViewportWidth, maxWidth);
    return changedMin || changedMax;
  }

  /** Keeps rc-motion's classes while applying the built-in slide inside the portal matrix. */
  function readSlide(current: TooltipPosition): Projection {
    const slide = options.getSlide();
    const classes = options.getMotion().className;
    const active = classes?.match(/-(appear|enter|leave)-active(?:\s|$)/)?.[1];
    if (!slide || !active) return [];

    const above = current.alignedPlacement === 'topLeft' || current.alignedPlacement === 'topRight';
    const origin = slide === 'down' || above ? '100%' : '0px';
    return [
      ['animation-name', `ant-overlay-slide-y-${active === 'leave' ? 'out' : 'in'}`],
      ['--ant-overlay-motion-origin-x', origin],
      ['--ant-overlay-motion-origin-y', origin]
    ];
  }

  /** The authored root layer and the projection are written by the same panel owner. */
  function apply(current: TooltipPosition) {
    const projected = projection ? [...projection, ...readSlide(current)] : undefined;
    options.applyPosition(current, projected);
  }

  defaultView?.addEventListener('resize', invalidateAlignment, { passive: true });
  const disconnect = connectPopup(popup, anchor, {
    ...options,
    get interactive() { return options.interactive; },
    // The reader can scroll past the field to reach the rest of a document panel.
    get allowOffscreenAnchor() { return scrollInDocument; },
    placement: 'bottom',
    // rc-trigger waits for the mouse event after a touch gesture.
    outsideEvents: 'mouse',
    outsidePointerPress: isNativeOutsidePress,
    isRelatedTarget: target => isPopupFocusWithin(popup, target),
    preserveFocus: false,
    autoAdjustOverflow: true,
    maxWidth: false,
    getPosition: measure,
    applyPosition: apply,
    onPlacement: (_, value) => options.onPlacement(value.alignedPlacement),
    onVisibilityChange: shown => {
      if (!shown) invalidateAlignment();
      options.onVisibilityChange?.(shown);
    }
  });
  const disconnectFocus = connectPickerFocus(popup, anchor, options);

  /** Removes its own listeners together with a common popup connection. */
  function destroy() {
    disconnectFocus();
    scrollTargets.forEach(target => target.removeEventListener('scroll', invalidateAlignment));
    defaultView?.removeEventListener('resize', invalidateAlignment);
    if (projection && position) options.applyPosition(position);
    disconnect();
    setDocumentScroll(false);
  }

  /** Marks the next visible measurement dirty after prepare or completion. */
  function forceAlign() {
    invalidateAlignment();
    disconnect.forceAlign();
  }

  return Object.assign(destroy, { forceAlign, refreshFrame: disconnect.forceAlign });
}
