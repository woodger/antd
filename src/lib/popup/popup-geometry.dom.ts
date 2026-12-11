// Measures cut-off areas in viewport coordinates for popup alignment. rc-trigger 3.10.1 util; MIT,
// vendor/LICENSE.rc-trigger.
import type { PopupArea } from './popup-position.engine';

type BrowserWindow = NonNullable<Document['defaultView']>;

/** Converts a measured border box to the CSS units used for Trigger alignment. */
export function getPopupBoxScale(
  box: Pick<DOMRectReadOnly, 'width' | 'height'>,
  style: Pick<CSSStyleDeclaration, 'width' | 'height'>
) {
  return {
    scaleX: Math.round(box.width / Number.parseFloat(style.width) * 1000) / 1000,
    scaleY: Math.round(box.height / Number.parseFloat(style.height) * 1000) / 1000
  };
}

export interface PopupPoint {
  readonly x: number;
  readonly y: number;
}

/** Totals the padding and border included in a measured border-box dimension. */
export function getPopupBoxEdges(css: CSSStyleDeclaration, axis: 'width' | 'height') {
  const edges = axis === 'width' ? ['Left', 'Right'] as const : ['Top', 'Bottom'] as const;
  let size = 0;
  for (const edge of edges) {
    size += Number.parseFloat(css[`padding${edge}`]);
    size += Number.parseFloat(css[`border${edge}Width`]);
  }
  return size;
}

/** Captures viewport coordinates. Clicks without pointer coordinates use the trigger element. */
export function getPopupEventPoint(event: MouseEvent): PopupPoint | undefined {
  if (event.type === 'click' && event.detail === 0 && event.clientX === 0 && event.clientY === 0) {
    return undefined;
  }

  return { x: event.clientX, y: event.clientY };
}

/** Finds ancestors who limit the visible area or report scrolling. */
export function getPopupScrollers(
  element: Element,
  from: HTMLElement | null = element.parentElement
) {
  // Rule 2: DOM-measurements begin after connecting the popup to the window.
  const view = element.ownerDocument.defaultView!;
  const nodes: HTMLElement[] = [];
  let parent = from;

  while (parent) {
    const style = view.getComputedStyle(parent);
    if ([style.overflow, style.overflowX, style.overflowY].some(value =>
      ['hidden', 'scroll', 'clip', 'auto'].includes(value))) {
      nodes.push(parent);
    }
    parent = parent.parentElement;
  }

  return nodes;
}

/** Walks the painted ancestry through a ShadowRoot host. */
function getPortalParent(element: Element, view: BrowserWindow) {
  if (element.parentElement) {
    return element.parentElement;
  }

  const root = element.getRootNode();
  return root instanceof view.ShadowRoot ? root.host : null;
}

/** Reads a CSS scale factor, including percentages in individual scale and zoom properties. */
function scaleFactor(value: string) {
  const number = Number.parseFloat(value);
  return value.endsWith('%') ? number / 100 : number;
}

/** Returns the positive planar scale, or undefined when a measured portal plane is needed. */
export function readPopupPortalScale(
  popup: HTMLElement,
  view: BrowserWindow
): [number, number] | undefined {
  let x = 1;
  let y = 1;
  for (let node = getPortalParent(popup, view); node; node = getPortalParent(node, view)) {
    const style = view.getComputedStyle(node);
    if (style.display === 'contents') continue;

    if (style.rotate !== 'none' || style.perspective !== 'none') {
      return;
    }
    if (style.transform !== 'none') {
      const matrix = new view.DOMMatrixReadOnly(style.transform);
      if (!matrix.is2D || matrix.b || matrix.c || matrix.a <= 0 || matrix.d <= 0) {
        return;
      }
      x *= matrix.a;
      y *= matrix.d;
    }
    if (style.scale !== 'none') {
      const [scaleX, scaleY = scaleX] = style.scale.split(' ');
      const factorX = scaleFactor(scaleX);
      const factorY = scaleFactor(scaleY);
      if (!(factorX > 0 && factorY > 0)) {
        return;
      }
      x *= factorX;
      y *= factorY;
    }
  }

  return [x, y];
}

/** Reads the conversion of CSS insets to physical pixels, including inherited CSS zoom. */
export function readPopupCSSZoom(
  popup: HTMLElement,
  style: CSSStyleDeclaration,
  view: BrowserWindow
) {
  if (popup.currentCSSZoom > 0) {
    return popup.currentCSSZoom;
  }

  let zoom = scaleFactor(style.zoom) || 1;
  for (let node = getPortalParent(popup, view); node; node = getPortalParent(node, view)) {
    const ancestor = view.getComputedStyle(node);
    if (ancestor.display !== 'contents') zoom *= scaleFactor(ancestor.zoom) || 1;
  }
  return zoom;
}

/** Watches the viewport and the scroll containers of both ends of an open popup. */
export function watchPopupViewport(
  anchor: Element,
  popup: Element,
  onChange: () => void,
  target?: HTMLElement | ShadowRoot
) {
  const view = popup.ownerDocument.defaultView;
  if (!view) {
    return;
  }

  const from = target && 'host' in target ? null : target ?? popup.parentElement;
  const anchorScrollers = getPopupScrollers(anchor);
  const popupScrollers = getPopupScrollers(popup, from);
  const scrollers = new Set<EventTarget>([view, ...anchorScrollers, ...popupScrollers]);
  for (const scroller of scrollers) {
    scroller.addEventListener('scroll', onChange, { passive: true });
  }
  view.addEventListener('resize', onChange, { passive: true });

  // The popup owner releases these subscriptions when the click surface closes.
  return () => {
    for (const scroller of scrollers) {
      scroller.removeEventListener('scroll', onChange);
    }
    view.removeEventListener('resize', onChange);
  };
}

/** Reads the numerical size of CSSOM and frames 0 for auto. */
function pixels(value: string) {
  return Number.parseFloat(value) || 0;
}

/** Preserves the accuracy of scale rc-trigger in the measurement of transformed ancestors. */
function viewportScale(physical: number, css: number) {
  const value = Math.round(physical / css * 1000) / 1000;
  return Number.isNaN(value) ? 1 : value;
}

/** Crosses the area with the internal boundaries of scroll containers. */
export function clipPopupArea(initial: PopupArea, scrollers: readonly HTMLElement[]) {
  const area = { ...initial };
  for (const node of scrollers) {
    const document = node.ownerDocument;
    // Rule 2: Containers are assembled from the same connected DOM.
    const view = document.defaultView!;
    if (node === document.body || node === document.documentElement) continue;

    const style = view.getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const left = pixels(style.borderLeftWidth);
    const right = pixels(style.borderRightWidth);
    const top = pixels(style.borderTopWidth);
    const bottom = pixels(style.borderBottomWidth);
    const scaleX = viewportScale(rect.width, node.offsetWidth);
    const scaleY = viewportScale(rect.height, node.offsetHeight);
    const marginX = style.overflow === 'clip' ? pixels(style.overflowClipMargin) * scaleX : 0;
    const marginY = style.overflow === 'clip' ? pixels(style.overflowClipMargin) * scaleY : 0;

    const clipLeft = rect.x + left * scaleX - marginX;
    const clipTop = rect.y + top * scaleY - marginY;
    const clipRight = clipLeft + rect.width + 2 * marginX - (left + right) * scaleX
      - (node.offsetWidth - node.clientWidth - left - right) * scaleX;
    const clipBottom = clipTop + rect.height + 2 * marginY - (top + bottom) * scaleY
      - (node.offsetHeight - node.clientHeight - top - bottom) * scaleY;

    area.left = Math.max(area.left, clipLeft);
    area.top = Math.max(area.top, clipTop);
    area.right = Math.min(area.right, clipRight);
    area.bottom = Math.min(area.bottom, clipBottom);
  }

  return area;
}
