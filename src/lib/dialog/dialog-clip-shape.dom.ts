// Reads basic-shape contours from the browser when perspective prevents using an SVG affine clip.
import { sampleDialogClipContours } from './dialog-overflow.engine';

// A closed offset-path wraps at 100%, including paths with several contours.
const pathEnd = 1 - 2 ** -24;

/** Resolves percentages, curves and rounded corners using CSS motion path in an isolated box. */
export function createDialogClipShapeReader(document: Document) {
  const frame = document.createElement('div');
  frame.inert = true;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'all:initial!important;position:fixed!important;inset:0 auto auto 0!important;'
    + 'contain:strict!important;visibility:hidden!important;pointer-events:none!important';
  const marker = document.createElement('i');
  marker.style.cssText = 'all:initial!important;position:absolute!important;inset:0 auto auto 0!important;'
    + 'width:0!important;height:0!important;offset-rotate:0deg!important;'
    + 'offset-anchor:0 0!important;offset-position:0 0!important';
  frame.append(marker);

  return read;

  /** Samples only when the caller needs a new contour for a shape or reference size. */
  function read(shape: string, width: number, height: number, scale = 1) {
    const motionPath = shape.replace(/^path\(\s*(?:evenodd|nonzero)\s*,\s*/, 'path(');
    marker.style.removeProperty('offset-path');
    marker.style.setProperty('offset-path', `${motionPath} border-box`, 'important');
    if (!marker.style.offsetPath || !(width >= 0 && height >= 0)) return;

    frame.style.setProperty('width', `${width}px`, 'important');
    frame.style.setProperty('height', `${height}px`, 'important');
    frame.style.setProperty('zoom', String(scale), 'important');
    document.documentElement.append(frame);
    try {
      const bounds = frame.getBoundingClientRect();
      const contours = sampleDialogClipContours(readAt, pathEnd);
      return {
        contours: scale === 1 ? contours : contours.map(points =>
          points.map(({ x, y }) => ({ x: x / scale, y: y / scale }))),
        evenOdd: /^(?:path|shape|polygon)\(\s*evenodd\b/.test(shape)
      };

      /** Samples normalized SVG lengths in projected pixels for the contour's error tolerance. */
      function readAt(progress: number) {
        marker.style.setProperty('offset-distance', `${progress * 100}%`, 'important');
        const point = marker.getBoundingClientRect();
        const scaleX = bounds.width && width ? width / bounds.width : 1;
        const scaleY = bounds.height && height ? height / bounds.height : 1;
        return {
          x: (point.x - bounds.x) * scaleX * scale,
          y: (point.y - bounds.y) * scaleY * scale
        };
      }
    }
    finally {
      frame.remove();
    }
  }
}
