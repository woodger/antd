// Measures a single symmetric SVG instance through its native clip, including the use's CSS cascade.
import type { DialogWindow } from './dialog-clip-plane.dom';
import type { DialogClipBox } from './dialog-overflow.engine';

interface InstanceMeasurement {
  url: string;
  border: DialogClipBox;
  inverse: DOMMatrix;
  bounds: DialogClipBox;
  rectangle: boolean;
  knownBox?: DialogClipBox;
}

const svgNamespace = 'http://www.w3.org/2000/svg';
// Normalize both axes so subpixel objectBoundingBox lengths survive the browser's hit-test grid.
const center = 4096;
const sampleSize = 0.125;

/** Keeps the hit target inside the active modal, where the rest of the document can be inert. */
export function createInstanceProbe(view: DialogWindow, dialog: HTMLDialogElement) {
  const svg = dialog.ownerDocument.createElementNS(svgNamespace, 'svg');
  if (typeof svg.checkIntersection !== 'function' || typeof svg.createSVGRect !== 'function') {
    return;
  }

  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'all:initial!important;position:absolute!important;inset:0 auto auto 0!important;'
    + 'width:0!important;height:0!important;overflow:hidden!important;opacity:0!important;'
    + 'pointer-events:none!important';
  const target = dialog.ownerDocument.createElementNS(svgNamespace, 'rect');
  target.style.cssText = 'all:initial!important;pointer-events:all!important';
  svg.append(target);
  // Chromium requires an SVGRect here even though the DOM types also accept DOMRect.
  const sample = svg.createSVGRect();
  sample.width = sampleSize;
  sample.height = sampleSize;
  return measure;

  /** Undo the shape transform so the two center lines expose its actual width and height. */
  function measure({ url, border, inverse, bounds, rectangle, knownBox }: InstanceMeasurement) {
    const middleX = (bounds.left + bounds.right) / 2;
    const middleY = (bounds.top + bounds.bottom) / 2;
    const unitX = (bounds.right - bounds.left) / center;
    const unitY = (bounds.bottom - bounds.top) / center;
    if (!(unitX > 0 && unitY > 0)) return;

    const plane = new view.DOMMatrix().translate(center, center)
      .scale(1 / unitX, 1 / unitY).translate(-middleX, -middleY).multiply(inverse);
    if (![plane.a, plane.b, plane.c, plane.d, plane.e, plane.f].every(Number.isFinite)) return;

    target.style.setProperty('transform', plane.toString(), 'important');
    target.style.setProperty('width', `${border.right}px`, 'important');
    target.style.setProperty('height', `${border.bottom}px`, 'important');
    target.style.setProperty('clip-path', url, 'important');
    dialog.append(svg);
    try {
      if (!contains(center, center) || contains(0, center) || contains(center, 0)) return;

      const left = knownBox ? center / 2 : edge(true, center);
      const top = knownBox ? center / 2 : edge(false, center);
      const halfWidth = (center - left) * unitX;
      const halfHeight = (center - top) * unitY;
      const instanceBox = knownBox ?? {
        left: middleX - halfWidth,
        right: middleX + halfWidth,
        top: middleY - halfHeight,
        bottom: middleY + halfHeight
      };
      if (!rectangle || contains(left + sampleSize, top + sampleSize)) return { instanceBox };

      const x = Math.min(halfWidth, radius(true, left, top) * unitX);
      const y = Math.min(halfHeight, radius(false, top, left) * unitY);
      return { instanceBox, cornerRadius: { x, y } };
    }
    finally {
      svg.remove();
    }
  }

  /** Extrapolate to the tangent. Near an ellipse tip, the chord grows with sqrt(depth). */
  function radius(horizontal: boolean, start: number, cross: number) {
    const near = edge(horizontal, cross + 0.5);
    const far = edge(horizontal, cross + 2);
    return Math.max(0, 2 * near - far - start);
  }

  /** On either half of an axis-aligned ellipse or rounded rectangle there is one crossing. */
  function edge(horizontal: boolean, cross: number) {
    let outside = 0;
    let inside = center;
    while (inside - outside > sampleSize / 4) {
      const mid = (outside + inside) / 2;
      const hit = horizontal ? contains(mid, cross) : contains(cross, mid);
      if (hit) inside = mid;
      else outside = mid;
    }
    return inside;
  }

  /** The lower right corner of the probe enters the top-left quadrant first. */
  function contains(x: number, y: number) {
    sample.x = x - sampleSize;
    sample.y = y - sampleSize;
    return svg.checkIntersection(target, sample);
  }
}
