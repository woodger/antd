// Aligns the native palette against the portal's scroll boundaries. The top layer keeps its
// document scroll behavior and projects positive axis-aligned scale from the portal ancestors.
import { clipPopupArea, getPopupScrollers } from '../popup/popup-geometry.dom';
import {
  getPopupAlignment,
  getPopupArrowStyle,
  type PopupFlipCache
} from '../popup/popup-position.engine';
import type {
  TooltipPosition,
  TooltipRect,
  TooltipSourcePlacement
} from '../tooltip/tooltip.engine';
import type { ColorPickerProps } from './color-picker.types';

type AlignmentOptions = TooltipSourcePlacement
  & Pick<ColorPickerProps, 'placement' | 'autoAdjustOverflow'>;
type BrowserWindow = NonNullable<Document['defaultView']>;
const portalScaleProperty = '--ant-color-picker-portal-scale';

/** Walks portal parents and continues through a ShadowRoot host. */
function getPortalParent(element: Element, view: BrowserWindow) {
  if (element.parentElement) {
    return element.parentElement;
  }

  const root = element.getRootNode();
  return root instanceof view.ShadowRoot ? root.host : null;
}

/** Reads a CSS scale factor, including percentages from the individual scale property. */
function scaleFactor(value: string) {
  const number = Number.parseFloat(value);
  return value.endsWith('%') ? number / 100 : number;
}

/** Recovers positive planar scale from the transforms which the top layer bypasses. */
function readPortalScale(popup: HTMLElement, view: BrowserWindow): [number, number] {
  let x = 1;
  let y = 1;
  for (let node = getPortalParent(popup, view); node; node = getPortalParent(node, view)) {
    const style = view.getComputedStyle(node);
    if (style.display === 'contents') continue;

    if (style.rotate !== 'none' || style.perspective !== 'none') {
      return [1, 1];
    }
    if (style.transform !== 'none') {
      const matrix = new view.DOMMatrixReadOnly(style.transform);
      if (!matrix.is2D || matrix.b || matrix.c || matrix.a <= 0 || matrix.d <= 0) {
        return [1, 1];
      }
      x *= matrix.a;
      y *= matrix.d;
    }
    if (style.scale !== 'none') {
      const [scaleX, scaleY = scaleX] = style.scale.split(' ');
      const factorX = scaleFactor(scaleX);
      const factorY = scaleFactor(scaleY);
      if (!(factorX > 0 && factorY > 0)) {
        return [1, 1];
      }
      x *= factorX;
      y *= factorY;
    }
  }

  return [x, y];
}

/** Reads the conversion of CSS insets to physical pixels, including inherited CSS zoom. */
function readZoom(popup: HTMLElement, style: CSSStyleDeclaration, view: BrowserWindow) {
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

/** Uses rc-trigger precision for the scale used to convert the arrow and offsets. */
function measuredScale(painted: number, css: string) {
  const ratio = painted / Number.parseFloat(css);
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return 1;
  }

  return Math.round(ratio * 1000) / 1000 || 1;
}

/** Keeps the flip history of one opening and measures the currently connected portal. */
export function createColorPickerAlignment(
  popup: HTMLElement,
  getOptions: () => AlignmentOptions,
  onAlign: (placement: string, arrowStyle: string) => void
) {
  const document = popup.ownerDocument;
  // Rule 2: The palette aligns only after the popup and trigger connect to the window.
  const view = document.defaultView!;
  const root = document.documentElement;
  let flips: PopupFlipCache = {};
  let previousPlacement: ColorPickerProps['placement'];
  let projected = false;

  return { measurePopup, getPosition };

  // Apply inherited scale before measuring bounds, independently of the popup's motion transform.
  function measurePopup() {
    const [x, y] = readPortalScale(popup, view);
    projected = x !== 1 || y !== 1;
    const scale = projected ? `${x} ${y}` : '';
    if (popup.style.getPropertyValue(portalScaleProperty) !== scale) {
      if (scale) {
        popup.style.setProperty(portalScaleProperty, scale);
      }
      else {
        popup.style.removeProperty(portalScaleProperty);
      }
    }
    return popup.getBoundingClientRect();
  }

  // Resolve viewport geometry before translating the result to native popover insets.
  function getPosition(target: DOMRect, bounds: DOMRect, viewport: TooltipRect): TooltipPosition {
    const { placement: requestedPlacement, pointAtCenter, ...options } = getOptions();
    const placement = requestedPlacement ?? 'bottomLeft';
    if (previousPlacement !== placement) flips = {};
    previousPlacement = placement;

    const right = viewport.x + viewport.width;
    const bottom = viewport.y + viewport.height;
    const scrollers = getPopupScrollers(popup);
    const visible = clipPopupArea({ left: viewport.x, top: viewport.y, right, bottom }, scrollers);
    const scroll = clipPopupArea({
      left: -root.scrollLeft,
      top: -root.scrollTop,
      right: root.scrollWidth - root.scrollLeft,
      bottom: root.scrollHeight - root.scrollTop
    }, scrollers);

    const style = view.getComputedStyle(popup);
    const fixed = style.position === 'fixed';
    const zoom = readZoom(popup, style, view);
    const scaled = projected || zoom !== 1;
    const scaleX = scaled ? measuredScale(bounds.width, style.width) : 1;
    const scaleY = scaled ? measuredScale(bounds.height, style.height) : 1;
    // Subtract the current insets to retain the painted origin, including transform-origin.
    const originX = scaled ? bounds.x - (Number.parseFloat(style.left) || 0) * zoom : 0;
    const originY = scaled ? bounds.y - (Number.parseFloat(style.top) || 0) * zoom : 0;

    const result = getPopupAlignment({
      target,
      popup: { left: originX, top: originY, width: bounds.width, height: bounds.height },
      mirror: { right, bottom },
      visible,
      scroll,
      scaleX,
      scaleY,
      ...options,
      placement,
      pointAtCenter: pointAtCenter ?? false,
      flips,
      htmlRegion: 'visibleFirst'
    });

    flips = result.flips;
    const actualPlacement = result.placement ?? placement;
    onAlign(actualPlacement, getPopupArrowStyle(result));
    const point = result.align.points?.[0];
    const x = point?.[1] === 'r' ? right - bounds.width - result.right * scaleX
      : originX + result.x * scaleX;
    const y = point?.[0] === 'b' ? bottom - bounds.height - result.bottom * scaleY
      : originY + result.y * scaleY;
    // Built-in placement names start with a side and may end with a corner suffix.
    const side = actualPlacement.replace(/(?:Left|Right|Top|Bottom)$/, '')
      .toLowerCase() as TooltipPosition['placement'];

    return {
      left: scaled ? (x - originX) / zoom : x + (fixed ? 0 : view.scrollX),
      top: scaled ? (y - originY) / zoom : y + (fixed ? 0 : view.scrollY),
      arrowX: result.arrowX,
      arrowY: result.arrowY,
      placement: side
    };
  }
}
