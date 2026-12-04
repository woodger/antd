// Aligns rc-picker's panel in the resolved portal or viewport. A live panel stays in the native
// top layer, and changed alignment props take effect at the existing measurement boundary.
import type { DatePickerPopupAlign, DatePickerProps } from './date-picker.types';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import { connectPopup } from '../popup/popup.dom';
import type { PopupCssMotionState } from '../popup/popup-css-motion.dom';
import { clipPopupArea, getPopupScrollers } from '../popup/popup-geometry.dom';
import { getPopupPlacement, getPopupPosition, type PopupSurfaceGeometry } from '../popup/popup-position.engine';
import {
  getTooltipPosition, getTooltipViewportInsets, type TooltipPosition, type TooltipRect
} from '../tooltip/tooltip.engine';
import {
  createPickerPopupPortal, pickerPopupAnchorWidth, pickerPopupViewportWidth
} from './picker-popup-portal.dom';

type Placement = NonNullable<DatePickerProps['placement']>;
type AlignmentProps = Pick<DatePickerProps, 'popupAlign' | 'builtinPlacements'> & {
  placement: Placement;
};
type ConnectionOptions = Pick<Parameters<typeof connectPopup>[2],
  'preserveFocus' | 'onDismiss' | 'onVisibilityChange' | 'interactive'> & {
  onPlacement: (placement: string | undefined) => void;
  applyPosition: (position: TooltipPosition, projection?: InlineStyleLayer) => void;
  getMotion: () => PopupCssMotionState;
  getSlide: () => 'up' | 'down' | undefined;
  canProject: () => boolean;
  getTarget: () => HTMLElement | ShadowRoot | undefined;
  getAuthoredStyle: () => string | undefined;
};

type Projection = Exclude<InlineStyleLayer, string | undefined>;
type AlignmentResult = ReturnType<typeof getPopupPosition>;
const documentScrollAttribute = 'data-picker-document-scroll';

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
  reference: DOMRect, bounds: DOMRect, viewport: TooltipRect, placement: Placement
): TooltipPosition {
  const horizontal = placement.endsWith('Right') ? 'right' : 'left';
  const vertical = placement.startsWith('top') ? 'top' : 'bottom';
  const result = getTooltipPosition(reference, bounds, viewport, vertical, true, horizontal, 4);
  const aligned = `${result.placement === 'top' ? 'top' : 'bottom'}${horizontal === 'right'
    ? 'Right' : 'Left'}` as const;

  return {
    ...result,
    left: Math.floor(result.left),
    top: Math.floor(result.top),
    sourceAlign: defaultPlacements[aligned]
  };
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
  const measurePortal = createPickerPopupPortal(popup, options.getTarget, options.getAuthoredStyle);

  /** The following dimension reads actual props after scroll or resize. */
  function invalidateAlignment() {
    needsMeasurement = true;
  }

  /** Carries scroll listeners when changing DOM-container panel. */
  function watchScrollers() {
    scrollTargets.forEach(target => target.removeEventListener('scroll', invalidateAlignment));
    popupScrollers = getPopupScrollers(popup);
    scrollTargets = new Set([...getPopupScrollers(anchor), ...popupScrollers]);
    if (defaultView) scrollTargets.add(defaultView);
    for (const target of scrollTargets) {
      target.addEventListener('scroll', invalidateAlignment, { passive: true });
    }
    parent = popup.parentNode;
    invalidateAlignment();
  }

  /** A fixed popover adds no scrollable area. Use the document only if the surface can. */
  function setDocumentScroll(enabled: boolean) {
    const previous = scrollInDocument;
    popup.toggleAttribute(documentScrollAttribute, enabled);
    scrollInDocument = enabled && defaultView?.getComputedStyle(popup).position === 'absolute';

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
    if (!position || !paintedMotion && options.interactive !== false) {
      const projected = options.canProject() ? measurePortal(reference.width, alignInPortal) : undefined;
      if (projected) {
        setDocumentScroll(false);
        previousOriginKey = '';
        const { plane, zoom } = projected;
        const measured = alignment;
        if (plane && measured) {
          const { bounds, alignment: result } = plane;
          projection = plane.projection;
          if (needsViewportFit(measured, bounds, viewport)) {
            position = fitPickerViewport(reference, bounds, viewport, measured.placement);
            const x = (position.left - bounds.left) / zoom;
            const y = (position.top - bounds.top) / zoom;
            projection = [...projection, ['translate', `${x}px ${y}px`, 'important']];
          }
          else {
            position = positionedPicker(result, bounds, measured.placement);
          }
        }
        else {
          projection = undefined;
          position = {
            ...position,
            left: -documentElement.clientWidth * 10,
            top: -documentElement.clientHeight * 10,
            placement: current.placement,
            arrowX: 0,
            arrowY: 0
          };
        }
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
    const maxWidth = `min(100vw, ${Math.max(0, viewport.width - 16)}px)`;
    const widthChanged = popup.style.getPropertyValue(pickerPopupViewportWidth) !== maxWidth;
    if (widthChanged) popup.style.setProperty(pickerPopupViewportWidth, maxWidth);
    const viewportBox = hadProjection || widthChanged ? popup.getBoundingClientRect() : bounds;
    const target = options.getTarget();
    const documentPortal = !target || target === body || target === documentElement;
    const modeChanged = setDocumentScroll(documentPortal && viewportBox.height > viewport.height);
    const box = modeChanged ? popup.getBoundingClientRect() : viewportBox;
    const geometry = {
      popup: { left: 0, top: 0, width: box.width, height: box.height },
      mirror: { right: viewport.x + viewport.width, bottom: viewport.y + viewport.height },
      scaleX: 1,
      scaleY: 1
    };
    const { measured, refresh } = readMeasuredAlignment(reference, geometry, viewport, current, placements);
    const { scrollX = 0, scrollY = 0 } = defaultView ?? {};
    // Scrolling to reach the panel must keep its chosen side and document position.
    const originKey = scrollInDocument ? [
      reference.x + scrollX, reference.y + scrollY, viewport.x, viewport.y,
      previousSizeKey, JSON.stringify(measured)
    ].join(':') : [reference.x, reference.y, viewport.x, viewport.y].join(':');
    const refreshViewport = refresh && !scrollInDocument;
    if (!position || refreshViewport || modeChanged || originKey !== previousOriginKey) {
      const result = solve(reference, geometry, viewport, measured);
      const insets = getTooltipViewportInsets(result, geometry);
      if (scrollInDocument) {
        const top = insets.top + scrollY;
        const { adjustY, shiftY } = measured.align.overflow ?? {};
        const fitVertically = measured.fitViewport || adjustY || shiftY;
        position = positionedPicker(result, {
          left: insets.left + scrollX, top: fitVertically ? Math.max(0, top) : top
        }, measured.placement);
      }
      else {
        position = needsViewportFit(measured, { ...geometry.popup, ...insets }, viewport)
          ? fitPickerViewport(reference, box, viewport, measured.placement)
          : positionedPicker(result, insets, measured.placement);
      }
    }
    previousOriginKey = originKey;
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
    autoAdjustOverflow: true,
    maxWidth: false,
    anchorWidthVariable: pickerPopupAnchorWidth,
    getPosition: measure,
    applyPosition: apply,
    onPlacement: (_, value) => options.onPlacement(value.alignedPlacement),
    onVisibilityChange: shown => {
      if (!shown) invalidateAlignment();
      options.onVisibilityChange?.(shown);
    }
  });

  /** Removes its own listeners together with a common popup connection. */
  function destroy() {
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
