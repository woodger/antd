// Matches rc-dropdown placement, bounds, and scroll dismissal for the Tabs overflow portal.
import {
  getPopupPosition,
  type PopupArea,
  type PopupFlipCache,
  type PopupRect,
  type PopupSurfaceGeometry
} from '../popup/popup-position.engine';
import {
  clipPopupArea,
  getPopupBoxEdges,
  getPopupScrollers,
  readPopupCSSZoom,
  readPopupPortalScale
} from '../popup/popup-geometry.dom';
import { createPopupPortalFit } from '../popup/popup-portal-fit.dom';
import { createPopupPortalProjection } from '../popup/popup-portal-projection.dom';
import type { TabsMoreAlign, TabsMorePlacements, TabsMorePlacement } from './tabs.types';

export interface TabsMorePlacementOptions {
  placement: TabsMorePlacement;
  placements: TabsMorePlacements;
  align?: TabsMoreAlign;
  alignPoint?: boolean;
}

/** CSS motion changes client rect; popup is aligned according to the original border box. */
export function getTabsMoreSize(element: HTMLElement) {
  const style = element.ownerDocument.defaultView!.getComputedStyle(element);
  const width = Number.parseFloat(style.width);
  const height = Number.parseFloat(style.height);
  const contentBox = style.boxSizing === 'content-box';

  return {
    width: Number.isFinite(width)
      ? width + (contentBox ? getPopupBoxEdges(style, 'width') : 0)
      : element.offsetWidth,
    height: Number.isFinite(height)
      ? height + (contentBox ? getPopupBoxEdges(style, 'height') : 0)
      : element.offsetHeight
  };
}

/** Returns the two clipping areas used by rc-trigger's alignment. */
export function getTabsMoreArea(popup: HTMLElement) {
  const root = popup.ownerDocument.documentElement;
  const parents = getPopupScrollers(popup);
  return {
    visible: clipPopupArea(
      { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight },
      parents
    ),
    scroll: clipPopupArea({
      left: -root.scrollLeft,
      top: -root.scrollTop,
      right: root.scrollWidth - root.scrollLeft,
      bottom: root.scrollHeight - root.scrollTop
    }, parents)
  };
}

/** Resolves the requested placement and preserves the complete callback payload. */
function solvePlacement(
  target: PopupRect,
  options: TabsMorePlacementOptions,
  flips: PopupFlipCache,
  areas: { visible: PopupArea; scroll: PopupArea; },
  geometry: PopupSurfaceGeometry
) {
  return getPopupPosition({
    target,
    ...geometry,
    ...areas,
    placements: options.placements,
    align: { ...options.placements[options.placement], ...options.align },
    alignPoint: options.alignPoint,
    flips
  });
}

/** Reads the ordinary fixed top-layer surface and restores its live insets after measurement. */
export function getTabsMorePosition(
  popup: HTMLElement,
  target: PopupRect,
  options: TabsMorePlacementOptions,
  flips: PopupFlipCache,
  areas = getTabsMoreArea(popup)
) {
  const saved = ['left', 'top', 'right', 'bottom', 'overflow', 'overflow-x', 'overflow-y']
    .map(name => [name, popup.style.getPropertyValue(name), popup.style.getPropertyPriority(name)]);
  popup.style.left = '0';
  popup.style.top = '0';
  popup.style.right = 'auto';
  popup.style.bottom = 'auto';
  popup.style.overflow = 'hidden';
  const box = popup.getBoundingClientRect();
  const size = getTabsMoreSize(popup);
  const sx = Math.round(box.width / size.width * 1000) / 1000;
  const sy = Math.round(box.height / size.height * 1000) / 1000;
  popup.style.left = 'auto';
  popup.style.top = 'auto';
  popup.style.right = '0';
  popup.style.bottom = '0';
  const mirror = popup.getBoundingClientRect();
  for (const [name, value, priority] of saved) {
    if (value) {
      popup.style.setProperty(name, value, priority);
    }
    else {
      popup.style.removeProperty(name);
    }
  }
  const scaleX = Number.isNaN(sx) ? 1 : sx;
  const scaleY = Number.isNaN(sy) ? 1 : sy;
  if (!scaleX || !scaleY) {
    return;
  }

  return solvePlacement(target, options, flips, areas, { popup: box, mirror, scaleX, scaleY });
}

/** Fits the live overlay to the ordinary portal box and returns its projected top-layer paint. */
export function createTabsMorePortalPosition(
  popup: HTMLElement,
  getContainer: () => ParentNode | undefined,
  getAuthoredStyle: () => string | undefined
) {
  const { body, documentElement, defaultView: view } = popup.ownerDocument;
  let project: ReturnType<typeof createPopupPortalProjection> | undefined;
  let minimum = '';
  let stretchScale = 1;
  let previousContainer: ParentNode | undefined;

  return measure;

  /** The stretch is expressed in the local CSS units of the current portal. */
  function prepareSizing(probe: HTMLElement) {
    if (!probe.style.minWidth) probe.style.minWidth = minimum;
  }

  /** Distinguishes an unavailable projection from an ordinary viewport panel. */
  function measure(
    target: PopupRect,
    options: TabsMorePlacementOptions,
    flips: PopupFlipCache,
    triggerWidth: number | undefined
  ) {
    const container = getContainer();
    if (!view || !container || popup.parentNode !== container) return;
    if (container !== previousContainer) {
      previousContainer = container;
      stretchScale = 1;
    }

    const style = view.getComputedStyle(popup);
    const zoom = readPopupCSSZoom(popup, style, view);
    const scale = readPopupPortalScale(popup, view);
    const transformed = zoom !== 1 || !scale || scale.some(axis => axis !== 1);
    if (!transformed && (container === body || container === documentElement)) return;

    const areas = getTabsMoreArea(popup);
    if (!project) {
      const fit = createPopupPortalFit(popup, view, prepareSizing);
      project = createPopupPortalProjection(popup, getAuthoredStyle, 'absolute', fit);
    }
    minimum = triggerWidth === undefined ? '' : `${triggerWidth / stretchScale}px`;
    let layout = project(style, zoom, align, !transformed);
    if (layout && triggerWidth !== undefined && layout.scaleX !== stretchScale) {
      stretchScale = layout.scaleX;
      minimum = `${triggerWidth / stretchScale}px`;
      layout = project(style, zoom, align, !transformed);
    }

    return { layout, areas };

    /** Measures both insets against the same flip history before publishing alignment. */
    function align(geometry: PopupSurfaceGeometry) {
      return solvePlacement(target, options, flips, areas, geometry);
    }
  }
}

/** Only ancestors/window, as useWatch; scrolling popup itself does not close alignPoint. */
export function watchTabsMoreScroll(popup: HTMLElement, target: HTMLElement, callback: () => void) {
  const view = popup.ownerDocument.defaultView!;
  const parents = new Set<EventTarget>([view, ...getPopupScrollers(target), ...getPopupScrollers(popup)]);
  for (const parent of parents) parent.addEventListener('scroll', callback, { passive: true });
  view.addEventListener('resize', callback, { passive: true });
  return () => {
    for (const parent of parents) parent.removeEventListener('scroll', callback);
    view.removeEventListener('resize', callback);
  };
}
