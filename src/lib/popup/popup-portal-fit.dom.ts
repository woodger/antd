// Lets the portal choose the popup's used size with its own containing block and insets.
// Real content stays in the top-layer popover, including during intrinsic size measurements.
import type { PopupPortalFit } from './popup-portal-projection.dom';
import { getPopupBoxEdges, readPopupCSSZoom } from './popup-geometry.dom';

/** Reports the popup's intrinsic sizes through a noninteractive replaced element. */
export function createPopupPortalFit(
  popup: HTMLElement,
  view: NonNullable<Document['defaultView']>,
  prepareSizing?: (probe: HTMLElement) => void,
  keepPaint?: () => boolean
): PopupPortalFit {
  const style = popup.style;
  let sizer: HTMLCanvasElement | undefined;

  return prepare;

  /** A percentage maximum contributes zero to the min-content width of a replaced element. */
  function createSizer() {
    const element = popup.ownerDocument.createElement('canvas');
    element.style.cssText = 'all:initial!important;display:block!important;max-width:100%!important';
    return element;
  }

  /** Reads content dimensions in place and restores the popup's current paint. */
  function measureContent<Value>(preserveTransform: boolean, read: () => Value): Value {
    const paint = style.cssText;
    style.setProperty('min-width', '0px', 'important');
    style.setProperty('max-width', 'none', 'important');
    style.setProperty('min-height', '0px', 'important');
    style.setProperty('max-height', 'none', 'important');
    if (!preserveTransform) {
      style.setProperty('transform', 'none', 'important');
      style.setProperty('rotate', 'none', 'important');
      style.setProperty('scale', 'none', 'important');
    }

    try {
      return read();
    }
    finally {
      style.cssText = paint;
    }
  }

  /** Converts the untransformed live rectangle to the portal's content-box CSS units. */
  function readContentSize(axis: 'width' | 'height', zoom: number, preserveTransform: boolean) {
    if (preserveTransform) {
      // Clearing a document popup's transform during a layout read can clamp page scroll.
      const css = view.getComputedStyle(popup);
      const size = Number.parseFloat(css[axis]);
      const edges = css.boxSizing === 'border-box' ? getPopupBoxEdges(css, axis) : 0;
      return Math.max(0, size - edges);
    }

    const bounds = popup.getBoundingClientRect();
    const css = view.getComputedStyle(popup);
    return Math.max(0, bounds[axis] / zoom - getPopupBoxEdges(css, axis));
  }

  /** The portal carries inherited custom properties from the trigger's original scope. */
  function copyVariables(probe: HTMLElement) {
    for (const name of style) {
      if (!name.startsWith('--') || probe.style.getPropertyValue(name)) continue;

      const value = style.getPropertyValue(name);
      probe.style.setProperty(name, value, style.getPropertyPriority(name));
    }
  }

  /** Passes the actual min-content and max-content widths to the regular portal layout. */
  function prepare(probe: HTMLElement, readSize: Parameters<PopupPortalFit>[1]) {
    const content = sizer ??= createSizer();
    copyVariables(probe);
    prepareSizing?.(probe);
    if (content.parentNode !== probe) probe.append(content);

    const css = view.getComputedStyle(popup);
    const zoom = readPopupCSSZoom(popup, css, view);
    const preserveTransform = keepPaint?.() ?? false;
    const widths = measureContent(preserveTransform, () => {
      style.setProperty('width', 'min-content', 'important');
      const min = readContentSize('width', zoom, preserveTransform);
      style.setProperty('width', 'max-content', 'important');
      const max = readContentSize('width', zoom, preserveTransform);
      return { min, max };
    });
    content.style.setProperty('min-width', `${widths.min}px`, 'important');
    content.style.setProperty('width', `${widths.max}px`, 'important');
    const heights = new Map<string, number>();

    return fitHeight;

    /** Uses the height of the live content at the width chosen for each set of insets. */
    function fitHeight() {
      const { width } = readSize();
      let height = heights.get(width);
      if (height === undefined) {
        height = measureContent(preserveTransform, () => {
          style.setProperty('width', width, 'important');
          style.setProperty('height', 'auto', 'important');
          style.setProperty('bottom', 'auto', 'important');
          return readContentSize('height', zoom, preserveTransform);
        });
        heights.set(width, height);
      }
      content.style.setProperty('height', `${height}px`, 'important');
    }
  }
}
