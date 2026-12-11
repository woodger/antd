// Measures an ancestor's border coordinate space without changing how it positions descendants.
import { getPopupBoxEdges } from '../popup/popup-geometry.dom';
import { getPopupPlaneProjection } from '../popup/popup-plane.engine';
import { dialogClipArea, fitDialogClipBox } from './dialog-overflow.engine';

export type DialogWindow = NonNullable<Document['defaultView']>;

/** Reads the used border size without rounding fractional edges to offsetWidth. */
export function getDialogBorderBox(node: HTMLElement, css: CSSStyleDeclaration) {
  const width = Number.parseFloat(css.width);
  const height = Number.parseFloat(css.height);
  const borderBox = css.boxSizing === 'border-box';
  return {
    width: Number.isFinite(width)
      ? width + (borderBox ? 0 : getPopupBoxEdges(css, 'width'))
      : node.offsetWidth,
    height: Number.isFinite(height)
      ? height + (borderBox ? 0 : getPopupBoxEdges(css, 'height'))
      : node.offsetHeight
  };
}

/** Follows slots and shadow hosts so clips apply to rendered descendants. */
export function dialogLayoutParent(node: Element, view: DialogWindow) {
  if (node.assignedSlot || node.parentElement) return node.assignedSlot ?? node.parentElement;

  const root = node.getRootNode();
  return root instanceof view.ShadowRoot ? root.host : null;
}

/** Marks boxes that need a projected plane rather than an axis-aligned bounding box. */
export function dialogHasTransform(css: CSSStyleDeclaration) {
  return [css.transform, css.rotate, css.scale, css.perspective, css.offsetPath]
    .some(value => value && value !== 'none');
}

/** Converts CSS coordinates of the viewport-sized top-layer surface to screen pixels. */
export function dialogScreenPlane(plane: readonly number[], zoom: number) {
  return plane.map((value, index) => index % 4 < 2 ? value * zoom : value);
}

/** Measures the origin, axes and perspective of CSS boxes using a shared set of probes. */
export function createDialogClipPlaneReader(document: Document) {
  const markers = [
    createMarker(0, 0),
    createMarker(1, 0),
    createMarker(1, 1),
    createMarker(0, 1)
  ] as const;

  return read;

  /** Samples the containing plane without making an unpositioned ancestor positioned. */
  function createMarker(x: number, y: number) {
    const marker = document.createElement('i');
    marker.inert = true;
    marker.style.cssText = 'all:initial!important;position:absolute!important;'
      + 'width:0!important;height:0!important;visibility:hidden!important;pointer-events:none!important';
    return { marker, x, y };
  }

  /** Reads an axis-aligned box directly and samples other boxes in their local axes. */
  function read(node: HTMLElement, css: CSSStyleDeclaration, transformed: boolean) {
    const { width, height } = getDialogBorderBox(node, css);
    if (!(width > 0 && height > 0)) return { width, height };

    const bounds = node.getBoundingClientRect();
    if (!transformed) {
      const plane = [
        bounds.width / width, 0, 0, 0,
        0, bounds.height / height, 0, 0,
        0, 0, 1, 0,
        bounds.left, bounds.top, 0, 1
      ];
      return { width, height, plane };
    }

    const sampled = sample(node);
    const origin = sampled && fitDialogClipBox(sampled, bounds, width, height);
    if (!sampled || !origin) return { width, height };

    const { x, y } = origin;
    const plane = [...sampled];
    plane[12] += x * plane[0] + y * plane[4];
    plane[13] += x * plane[1] + y * plane[5];
    plane[15] += x * plane[3] + y * plane[7];
    return { width, height, plane };
  }

  /** Reads the actual axes, including perspective and scroll offsets. */
  function sample(node: HTMLElement) {
    const unit = Math.max(1, Math.min(100, node.clientWidth, node.clientHeight));
    for (const { marker, x, y } of markers) {
      marker.style.setProperty('left', `${node.scrollLeft + x * unit}px`, 'important');
      marker.style.setProperty('top', `${node.scrollTop + y * unit}px`, 'important');
    }
    node.append(...markers.map(({ marker }) => marker));
    try {
      const [a, b, c, d] = markers.map(({ marker }) => {
        const { x, y } = marker.getBoundingClientRect();
        return { x, y };
      });
      if (!dialogClipArea([a, b, c, d])) return;

      return getPopupPlaneProjection([a, b, c, d], unit);
    }
    finally {
      for (const { marker } of markers) marker.remove();
    }
  }
}
