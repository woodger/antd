// Measures the ordinary portal plane used by rc-trigger 3.10.1 (MIT, vendor/LICENSE.rc-trigger).
// The probe carries coordinates and intrinsic dimensions. The live surface stays in the top layer.
import { getPopupPlaneProjection } from './popup-plane.engine';
import { getPopupBoxEdges } from './popup-geometry.dom';
import type { getPopupPosition, PopupSurfaceGeometry } from './popup-position.engine';
import type { InlineStyleLayer } from '../style/inline-style.engine';

type Alignment = ReturnType<typeof getPopupPosition>;
interface PopupLayoutSize {
  width: string;
  height: string;
}

/** Supplies the intrinsic content dimensions before each read of the probe's box. */
export type PopupPortalFit = (probe: HTMLElement, readSize: () => PopupLayoutSize) => () => void;
const sampleUnit = 100;

/** Samples the portal's border-box plane without copying the popup contents. */
export function createPopupPortalProjection(
  popup: HTMLElement,
  getAuthoredStyle: () => string | undefined,
  referencePosition?: 'absolute',
  fitPopup?: PopupPortalFit
) {
  const document = popup.ownerDocument;
  // The probe is connected and measured only from the native popup's browser controller.
  const view = document.defaultView!;
  const probe = document.createElement(popup.localName);
  probe.inert = true;
  probe.setAttribute('aria-hidden', 'true');

  const origin = createMarker();
  const rightEdge = createMarker();
  const farCorner = createMarker();
  const bottomEdge = createMarker();
  probe.append(origin, rightEdge, farCorner, bottomEdge);

  return measure;

  /** Creates a zero-size marker in the popup's own CSS coordinate space. */
  function createMarker() {
    const node = document.createElement('i');
    node.style.cssText = 'all:initial!important;'
      + 'position:absolute!important;'
      + 'width:0!important;'
      + 'height:0!important;'
      + 'visibility:hidden!important;'
      + 'pointer-events:none!important;';
    return node;
  }

  /** Copies sizing and semantic CSS while keeping the probe inert and out of view. */
  function prepareProbe(style: CSSStyleDeclaration) {
    probe.className = popup.className;
    probe.dir = popup.dir;
    for (const name of probe.getAttributeNames()) {
      if (name.startsWith('data-') && !popup.hasAttribute(name)) {
        probe.removeAttribute(name);
      }
    }
    for (const attribute of popup.attributes) {
      if (attribute.name.startsWith('data-')) {
        probe.setAttribute(attribute.name, attribute.value);
      }
    }
    probe.style.cssText = getAuthoredStyle() ?? '';
    probe.style.setProperty('display', 'block', 'important');
    probe.style.setProperty('visibility', 'hidden', 'important');
    probe.style.setProperty('pointer-events', 'none', 'important');
    probe.style.setProperty('animation', 'none', 'important');
    probe.style.setProperty('transition', 'none', 'important');
    if (!fitPopup) {
      probe.style.setProperty('width', style.width, 'important');
      probe.style.setProperty('height', style.height, 'important');
      probe.style.setProperty('min-width', '0', 'important');
      probe.style.setProperty('max-width', 'none', 'important');
      probe.style.setProperty('min-height', '0', 'important');
      probe.style.setProperty('max-height', 'none', 'important');
    }
  }

  /** Measures the two inset origins that rc-trigger uses to resolve dynamic placement. */
  function readGeometry(fit?: () => void): PopupSurfaceGeometry {
    probe.style.left = '0px';
    probe.style.top = '0px';
    probe.style.right = 'auto';
    probe.style.bottom = 'auto';
    probe.style.overflow = 'hidden';
    fit?.();
    const rect = probe.getBoundingClientRect();
    const style = view.getComputedStyle(probe);
    const scaleX = Math.round(rect.width / Number.parseFloat(style.width) * 1000) / 1000;
    const scaleY = Math.round(rect.height / Number.parseFloat(style.height) * 1000) / 1000;

    probe.style.left = 'auto';
    probe.style.top = 'auto';
    probe.style.right = '0px';
    probe.style.bottom = '0px';
    fit?.();
    const mirror = probe.getBoundingClientRect();

    return {
      popup: rect,
      mirror: { right: mirror.right, bottom: mirror.bottom },
      scaleX,
      scaleY
    };
  }

  /** Applies source insets beneath any explicit semantic root style. */
  function applyAlignment(result: Alignment) {
    const point = result.align.points?.[0];
    const dynamicInset = result.align.dynamicInset || result.align._experimental?.dynamicInset;
    const right = dynamicInset && point?.[1] === 'r';
    const bottom = dynamicInset && point?.[0] === 'b';
    probe.style.left ||= right ? 'auto' : `${result.x}px`;
    probe.style.right ||= right ? `${result.right}px` : 'auto';
    probe.style.top ||= bottom ? 'auto' : `${result.y}px`;
    probe.style.bottom ||= bottom ? `${result.bottom}px` : 'auto';
    if (!probe.style.getPropertyValue('--arrow-x')) {
      probe.style.setProperty('--arrow-x', `${result.arrowX}px`);
    }
    if (!probe.style.getPropertyValue('--arrow-y')) {
      probe.style.setProperty('--arrow-y', `${result.arrowY}px`);
    }
  }

  /** Converts a physical marker to the native popover's unzoomed coordinate system. */
  function readMarker(node: HTMLElement, x: number, y: number, fixed: boolean, zoom: number) {
    node.style.setProperty('left', `${x - probe.clientLeft}px`, 'important');
    node.style.setProperty('top', `${y - probe.clientTop}px`, 'important');
    const rect = node.getBoundingClientRect();

    return {
      x: (rect.x + (fixed ? 0 : view.scrollX)) / zoom,
      y: (rect.y + (fixed ? 0 : view.scrollY)) / zoom
    };
  }

  /** Composes built-in zoom and slide motion around the source origin in the sampled plane. */
  function renderProjection(
    zoom: number,
    fixed: boolean,
    size?: PopupLayoutSize
  ): Exclude<InlineStyleLayer, string> {
    const css = view.getComputedStyle(probe);
    const [sourceX, sourceY] = css.transformOrigin.split(' ');
    const originX = `var(--ant-overlay-motion-origin-x, ${sourceX})`;
    const originY = `var(--ant-overlay-motion-origin-y, ${sourceY})`;
    const unit = Math.min(sampleUnit, probe.offsetWidth, probe.offsetHeight);
    if (!unit) {
      return;
    }

    const matrix = getPopupPlaneProjection([
      readMarker(origin, 0, 0, fixed, zoom),
      readMarker(rightEdge, unit, 0, fixed, zoom),
      readMarker(farCorner, unit, unit, fixed, zoom),
      readMarker(bottomEdge, 0, unit, fixed, zoom)
    ], unit);
    if (!matrix.every(Number.isFinite)) {
      return;
    }

    const transform = `matrix3d(${matrix.join(',')}) translate(${originX}, ${originY})`
      + ' scale(var(--ant-overlay-motion-scale, 1))'
      + ' scaleX(var(--ant-overlay-motion-scale-x, 1))'
      + ' scaleY(var(--ant-overlay-motion-scale-y, 1))'
      + ` translate(calc(-1 * ${originX}), calc(-1 * ${originY}))`;
    return [
      ['position', fixed ? 'fixed' : 'absolute', 'important'],
      ['left', '0px', 'important'],
      ['top', '0px', 'important'],
      ['right', 'auto', 'important'],
      ['bottom', 'auto', 'important'],
      ['margin', '0px', 'important'],
      ['translate', 'none', 'important'],
      ['rotate', 'none', 'important'],
      ['scale', 'none', 'important'],
      ['offset-path', 'none', 'important'],
      ['transform-origin', '0px 0px', 'important'],
      ['transform', transform, 'important'],
      ...readProjectedSize(css, size)
    ];
  }

  /** Locks in the used box from the portal before rendering against the top-layer viewport. */
  function readProjectedSize(
    css: CSSStyleDeclaration,
    size?: PopupLayoutSize
  ): Exclude<InlineStyleLayer, string | undefined> {
    if (!size) return [];

    return [
      ['width', size.width, 'important'],
      ['height', size.height, 'important'],
      ['min-width', css.minWidth.endsWith('px') ? css.minWidth : '0px', 'important'],
      ['max-width', 'none', 'important'],
      ['min-height', '0px', 'important'],
      ['max-height', 'none', 'important']
    ];
  }

  /** Reads a source alignment and its painted plane in one synchronous portal visit. */
  function measure(
    style: CSSStyleDeclaration,
    zoom: number,
    align: (geometry: PopupSurfaceGeometry) => Alignment,
    untransformed = false,
    target?: HTMLElement | ShadowRoot
  ) {
    prepareProbe(style);
    if (target) {
      target.append(probe);
    }
    else {
      popup.before(probe);
    }
    try {
      const fixed = view.getComputedStyle(probe).position === 'fixed';
      if (referencePosition) {
        probe.style.setProperty('--ant-overlay-position', referencePosition);
      }
      const fit = fitPopup?.(probe, readSize);
      const baseStyle = probe.style.cssText;
      const geometry = readGeometry(fit);
      if (!(geometry.scaleX > 0 && geometry.scaleY > 0)
        || !Number.isFinite(geometry.scaleX) || !Number.isFinite(geometry.scaleY)) {
        return;
      }

      const alignment = align(geometry);
      probe.style.cssText = baseStyle;
      applyAlignment(alignment);
      fit?.();
      const bounds = probe.getBoundingClientRect();
      const projection = renderProjection(zoom, fixed, fit ? readSize() : undefined);
      return projection ? { alignment, bounds, projection, scaleX: geometry.scaleX, fixed } : undefined;
    }
    finally {
      probe.remove();
    }

    /** Preserves fractional layout units without a round trip through CSSOM's px strings. */
    function readSize(): PopupLayoutSize {
      const css = view.getComputedStyle(probe);
      if (!untransformed || css.transform !== 'none'
        || css.scale !== 'none' || css.rotate !== 'none') {
        return { width: css.width, height: css.height };
      }

      const box = probe.getBoundingClientRect();
      if (css.boxSizing === 'border-box') {
        return { width: `${box.width}px`, height: `${box.height}px` };
      }

      const width = Math.max(0, box.width - getPopupBoxEdges(css, 'width'));
      const height = Math.max(0, box.height - getPopupBoxEdges(css, 'height'));
      return { width: `${width}px`, height: `${height}px` };
    }
  }
}
