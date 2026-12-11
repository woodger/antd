// Connects overlay placement to the resolved custom portal, including clipping, transforms,
// and the containing block used for intrinsic and relative sizing.
import {
  getTooltipAlignedPosition,
  getTooltipPosition,
  getTooltipSourceAlignment,
  getTooltipViewportInsets,
  isTooltipCorner,
  usesConfiguredTooltipGeometry,
  type TooltipPosition,
  type TooltipPositionContext,
  type TooltipPositionOptions,
  type TooltipRect
} from '../tooltip/tooltip.engine';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import type { TooltipPlacement } from '../tooltip/tooltip.types';
import {
  clipPopupArea,
  getPopupScrollers,
  readPopupCSSZoom,
  readPopupPortalScale
} from './popup-geometry.dom';
import { createPopupPortalProjection, type PopupPortalFit } from './popup-portal-projection.dom';
import type {
  getPopupPosition, PopupArea, PopupSourceAlign, PopupSurfaceGeometry
} from './popup-position.engine';

export interface OverlayPortalOptions {
  getTarget: () => HTMLElement | ShadowRoot | undefined;
  getAuthoredStyle: () => string | undefined;
  fitPopup?: PopupPortalFit;
  /** A named consumer animation can own the live surface transform. */
  canProject?: () => boolean;
  /** Keeps a collapsed portal surface hidden until its CSS plane can be measured. */
  hideUnmeasurable?: boolean;
  /** A component can supply its Source map when the portal constrains placement. */
  getAlignment?: () => {
    placement: TooltipPlacement;
    placements: Readonly<Record<string, PopupSourceAlign>>;
    align: PopupSourceAlign;
    /** Source alignment can use a different trigger box from native visibility and fallback. */
    anchor?: DOMRect;
  } | undefined;
}

export interface PopupMeasuredPosition {
  position: TooltipPosition;
  bounds: DOMRect;
  projection?: InlineStyleLayer;
  scaleX?: number;
  scaleY?: number;
}

/** Maintains one surface and releases its projection when the portal stops using it. */
export function createOverlayPortalAlignment(
  popup: HTMLElement,
  portal: OverlayPortalOptions,
  writePosition: (position: TooltipPosition, projection?: InlineStyleLayer) => void
) {
  const document = popup.ownerDocument;
  // The viewport connection is only created for a mounted popup.
  const view = document.defaultView!;
  let measurePlane: ReturnType<typeof createPopupPortalProjection> | undefined;
  let planeFit: PopupPortalFit | undefined;
  let appliedProjection: { position: TooltipPosition; style: InlineStyleLayer; } | undefined;

  return { getPosition, applyPosition, clearProjection };

  /** Removes viewport-specific insets and transforms through the existing style reconciler. */
  function clearProjection() {
    const previous = appliedProjection;
    if (previous) {
      appliedProjection = undefined;
      writePosition(previous.position);
    }
  }

  /** Applies styles after onPopupAlign has received the live surface and resolved metadata. */
  function applyPosition(position: TooltipPosition, projection?: InlineStyleLayer) {
    appliedProjection = projection ? { position, style: projection } : undefined;
    writePosition(position, projection);
  }

  /** Reads the native box and restores the last paint before delivering alignment callbacks. */
  function readNativeLayout(bounds: DOMRect) {
    const previous = appliedProjection;
    if (!previous) {
      return { bounds, absolute: view.getComputedStyle(popup).position === 'absolute' };
    }

    writePosition(previous.position);
    try {
      return {
        bounds: popup.getBoundingClientRect(),
        absolute: view.getComputedStyle(popup).position === 'absolute'
      };
    }
    finally {
      writePosition(previous.position, previous.style);
    }
  }

  /** Resolves custom portal clipping, alignment, and paint without moving the live surface. */
  function getPosition(
    anchor: DOMRect,
    bounds: DOMRect,
    viewport: TooltipRect,
    nativeOptions: TooltipPositionOptions,
    nativeContext: TooltipPositionContext,
    getNativePosition: (bounds: DOMRect) => TooltipPosition
  ): PopupMeasuredPosition | undefined {
    const target = portal.getTarget();
    if (!target || popup.parentNode !== target) {
      return restoreNativePosition();
    }

    const fit = portal.fitPopup;
    if (appliedProjection && planeFit && planeFit !== fit) {
      // The old used dimensions no longer own the box after a relative style is removed.
      clearProjection();
      bounds = popup.getBoundingClientRect();
    }

    const style = view.getComputedStyle(popup);
    const zoom = readPopupCSSZoom(popup, style, view);
    const scale = readPopupPortalScale(popup, view);
    const transformed = zoom !== 1 || !scale || scale.some(value => value !== 1);
    // Fit-content and relative dimensions resolve in the custom containing block even at scale 1.
    const fitContainer = fit && target !== document.body
      && target !== document.documentElement;
    const needsProjection = transformed || fitContainer;
    const scrollers = getPopupScrollers(popup).filter(node =>
      node !== document.body && node !== document.documentElement);
    if (!needsProjection && !scrollers.length) {
      return restoreNativePosition();
    }

    const alignment = portal.getAlignment?.();
    const sourceAnchor = alignment?.anchor ?? anchor;
    const options = alignment
      ? { ...nativeOptions, placement: alignment.placement }
      : nativeOptions;
    const context = alignment
      ? { ...nativeContext, builtinPlacements: alignment.placements, align: alignment.align }
      : nativeContext;
    const viewportArea = toArea(viewport);
    const visible = clipPopupArea(viewportArea, scrollers);
    const scroll = clipPopupArea(toArea(context.scrollRegion ?? viewport), scrollers);
    const clippedViewport = toViewport(visible) ?? viewport;
    const source = isTooltipCorner(options.placement)
      || usesConfiguredTooltipGeometry(options.autoAdjustOverflow, context);
    if (needsProjection && portal.canProject?.() !== false) {
      if (!measurePlane || planeFit !== fit) {
        measurePlane = createPopupPortalProjection(popup, portal.getAuthoredStyle, 'absolute', fit);
        planeFit = fit;
      }
      const plane = measurePlane(style, zoom, calculate, !transformed);
      if (plane) {
        const coords = { left: plane.bounds.x, top: plane.bounds.y };
        return {
          position: getTooltipAlignedPosition(plane.alignment, coords, options.placement, context),
          bounds: plane.bounds,
          projection: plane.projection,
          scaleX: plane.scaleX,
          scaleY: plane.scaleY
        };
      }
      if (portal.hideUnmeasurable) {
        return {
          position: getNativePosition(bounds),
          bounds,
          projection: [['visibility', 'hidden', 'important']]
        };
      }
    }

    if (!scrollers.length) {
      return restoreNativePosition();
    }

    const native = readNativeLayout(bounds);
    const measured = native.bounds;
    const geometry = {
      popup: { left: 0, top: 0, width: measured.width, height: measured.height },
      mirror: { right: viewportArea.right, bottom: viewportArea.bottom },
      scaleX: 1,
      scaleY: 1
    };
    const result = calculate(geometry);
    const insets = getTooltipViewportInsets(result, geometry);
    if (native.absolute) {
      insets.left += view.scrollX;
      insets.top += view.scrollY;
    }
    return {
      position: getTooltipAlignedPosition(result, insets, options.placement, context),
      bounds: measured
    };

    /** Uses the selected positioning contract in the portal's measured areas. */
    function calculate(surface: PopupSurfaceGeometry): ReturnType<typeof getPopupPosition> {
      if (source) {
        return getTooltipSourceAlignment(
          sourceAnchor, { ...surface, visible, scroll }, options, context
        );
      }

      // Native padding, gap and side selection still apply when a portal supplies the box.
      const position = getTooltipPosition(
        anchor, surface.popup, clippedViewport, options.placement,
        options.autoAdjustOverflow, options.align, options.gap, context
      );
      return {
        x: (position.left - surface.popup.left) / surface.scaleX,
        y: (position.top - surface.popup.top) / surface.scaleY,
        right: 0,
        bottom: 0,
        arrowX: position.arrowX / surface.scaleX,
        arrowY: position.arrowY / surface.scaleY,
        placement: position.placement,
        flips: {},
        align: { points: ['tl', 'tl'] }
      };
    }

    /** Re-measures the unprojected box after a container move or live transform removal. */
    function restoreNativePosition() {
      if (!appliedProjection) {
        return;
      }
      const measured = readNativeLayout(bounds).bounds;
      return { position: getNativePosition(measured), bounds: measured };
    }
  }
}

/** Converts the measured viewport to the intersection shape used by the placement engine. */
function toArea(rect: TooltipRect): PopupArea {
  return {
    left: rect.x,
    top: rect.y,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height
  };
}

/** Maps a nonempty clip area to the native placement engine's viewport. */
function toViewport(area: PopupArea): TooltipRect | undefined {
  if (area.right <= area.left || area.bottom <= area.top) {
    return;
  }
  return {
    x: area.left,
    y: area.top,
    width: area.right - area.left,
    height: area.bottom - area.top
  };
}
