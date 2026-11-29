// Aligns the native palette against the portal's scroll boundaries. The top layer keeps its
// document scroll behavior. Non-axis-aligned portals need a measured CSS plane for alignment.
import {
  clipPopupArea,
  getPopupScrollers,
  readPopupCSSZoom,
  readPopupPortalScale
} from '../popup/popup-geometry.dom';
import {
  getPopupAlignment,
  getPopupArrowStyle,
  type PopupFlipCache,
  type PopupSurfaceGeometry
} from '../popup/popup-position.engine';
import type {
  TooltipPosition,
  TooltipRect,
  TooltipSourcePlacement
} from '../tooltip/tooltip.engine';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import type { ColorPickerProps } from './color-picker.types';
import { createPopupPortalProjection } from '../popup/popup-portal-projection.dom';

type AlignmentOptions = TooltipSourcePlacement
  & Pick<ColorPickerProps, 'placement' | 'autoAdjustOverflow'>;
const portalScaleProperty = '--ant-color-picker-portal-scale';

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
  options: {
    getOptions: () => AlignmentOptions;
    getAuthoredStyle: () => string | undefined;
    onAlign: (placement: string, arrowStyle: string) => void;
    writePosition: (position: TooltipPosition, projection?: InlineStyleLayer) => void;
  }
) {
  const document = popup.ownerDocument;
  // Rule 2: The palette aligns only after the popup and trigger connect to the window.
  const view = document.defaultView!;
  const root = document.documentElement;
  let flips: PopupFlipCache = {};
  let previousPlacement: ColorPickerProps['placement'];
  let portalScale: [number, number] | undefined;
  let measurePlane: ReturnType<typeof createPopupPortalProjection> | undefined;
  let projection: InlineStyleLayer;
  let lastPosition: TooltipPosition | undefined;

  return { measurePopup, getPosition, applyPosition, clearProjection };

  // Restore author styles before measuring a surface which no longer needs a projected plane.
  function clearProjection() {
    if (projection && lastPosition) {
      projection = undefined;
      options.writePosition(lastPosition);
    }
  }

  // Apply inherited scale before measuring bounds, independently of the popup's motion transform.
  function measurePopup() {
    portalScale = readPopupPortalScale(popup, view);
    if (portalScale) clearProjection();
    const [x, y] = portalScale ?? [1, 1];
    const scale = x !== 1 || y !== 1 ? `${x} ${y}` : '';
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
    const {
      placement: requestedPlacement,
      pointAtCenter,
      ...placementOptions
    } = options.getOptions();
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
    const zoom = readPopupCSSZoom(popup, style, view);
    // Both native and measured portal geometry use the same placement and flip history.
    const calculate = (surface: PopupSurfaceGeometry) => getPopupAlignment({
      target,
      visible,
      scroll,
      ...surface,
      ...placementOptions,
      placement,
      pointAtCenter: pointAtCenter ?? false,
      flips,
      htmlRegion: 'visibleFirst'
    });

    const plane = portalScale ? undefined : projectPortal();
    const { result, left, top } = plane ? {
      result: plane.alignment,
      left: plane.bounds.x,
      top: plane.bounds.y
    } : getNativePosition();

    flips = result.flips;
    projection = plane?.projection;
    const actualPlacement = result.placement ?? placement;
    options.onAlign(actualPlacement, getPopupArrowStyle(result));
    // Built-in placement names start with a side and may end with a corner suffix.
    const side = actualPlacement.replace(/(?:Left|Right|Top|Bottom)$/, '')
      .toLowerCase() as TooltipPosition['placement'];

    return {
      left,
      top,
      arrowX: result.arrowX,
      arrowY: result.arrowY,
      placement: side
    };

    // Only a transformed axis or perspective needs the ordinary portal's layout and painted plane.
    function projectPortal() {
      measurePlane ??= createPopupPortalProjection(popup, options.getAuthoredStyle);
      return measurePlane(style, zoom, calculate);
    }

    // The regular path keeps the native document overflow and viewport rounding behavior.
    function getNativePosition() {
      if (projection) {
        clearProjection();
        bounds = popup.getBoundingClientRect();
      }
      const fixed = style.position === 'fixed';
      const scaled = zoom !== 1 || Boolean(portalScale?.some(value => value !== 1));
      const scaleX = scaled ? measuredScale(bounds.width, style.width) : 1;
      const scaleY = scaled ? measuredScale(bounds.height, style.height) : 1;
      // Subtract the current insets and retain the painted origin, including transform-origin.
      const originX = scaled ? bounds.x - (Number.parseFloat(style.left) || 0) * zoom : 0;
      const originY = scaled ? bounds.y - (Number.parseFloat(style.top) || 0) * zoom : 0;
      const result = calculate({
        popup: { left: originX, top: originY, width: bounds.width, height: bounds.height },
        mirror: { right, bottom },
        scaleX,
        scaleY
      });

      const point = result.align.points?.[0];
      const x = point?.[1] === 'r' ? right - bounds.width - result.right * scaleX
        : originX + result.x * scaleX;
      const y = point?.[0] === 'b' ? bottom - bounds.height - result.bottom * scaleY
        : originY + result.y * scaleY;

      return {
        result,
        left: scaled ? (x - originX) / zoom : x + (fixed ? 0 : view.scrollX),
        top: scaled ? (y - originY) / zoom : y + (fixed ? 0 : view.scrollY)
      };
    }
  }

  // The inline-style controller restores authored declarations when the projection is released.
  function applyPosition(value: TooltipPosition) {
    lastPosition = value;
    options.writePosition(value, projection);
  }
}
