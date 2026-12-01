// Measures the rc-picker popup in its containing block while keeping live content in the top layer.
import { readPopupCSSZoom, readPopupPortalScale } from '../popup/popup-geometry.dom';
import { createPopupPortalFit } from '../popup/popup-portal-fit.dom';
import { createPopupPortalProjection } from '../popup/popup-portal-projection.dom';
import type { getPopupPosition, PopupSurfaceGeometry } from '../popup/popup-position.engine';

export const pickerPopupAnchorWidth = '--ant-picker-popup-anchor-width';
export const pickerPopupViewportWidth = '--ant-picker-popup-max-width';

/** Reuses the portal's used width, including the selector stretch in local CSS units. */
export function createPickerPopupPortal(
  popup: HTMLElement,
  getTarget: () => HTMLElement | ShadowRoot | undefined,
  getAuthoredStyle: () => string | undefined
) {
  const { body, documentElement, defaultView: view } = popup.ownerDocument;
  let measurePlane: ReturnType<typeof createPopupPortalProjection> | undefined;
  let previousTarget: HTMLElement | ShadowRoot | undefined;
  let scaleX = 1;
  let minimumWidth = 0;

  return measure;

  /** Source stretch participates in the probe's intrinsic sizing and semantic styles can override it. */
  function prepareSizing(probe: HTMLElement) {
    probe.style.setProperty(pickerPopupAnchorWidth, `${minimumWidth}px`);
    probe.style.setProperty(pickerPopupViewportWidth, 'none');
  }

  /** Distinguishes a collapsed portal plane from an ordinary viewport popup. */
  function measure(
    anchorWidth: number,
    align: (surface: PopupSurfaceGeometry) => ReturnType<typeof getPopupPosition>
  ) {
    const target = getTarget();
    if (!view || !target || popup.parentNode !== target) return;
    if (previousTarget !== target) {
      previousTarget = target;
      scaleX = 1;
    }

    const style = view.getComputedStyle(popup);
    const zoom = readPopupCSSZoom(popup, style, view);
    const scale = readPopupPortalScale(popup, view);
    const transformed = zoom !== 1 || !scale || scale.some(value => value !== 1);
    if (!transformed && (target === body || target === documentElement)) return;

    if (!measurePlane) {
      const fit = createPopupPortalFit(popup, view, prepareSizing);
      measurePlane = createPopupPortalProjection(popup, getAuthoredStyle, 'absolute', fit);
    }
    minimumWidth = anchorWidth / scaleX;
    let plane = measurePlane(style, zoom, align, !transformed);
    if (plane && scaleX !== plane.scaleX) {
      // Stretch can itself change the measured scale in a perspective plane.
      scaleX = plane.scaleX;
      minimumWidth = anchorWidth / scaleX;
      plane = measurePlane(style, zoom, align, !transformed);
    }

    return { plane, zoom };
  }
}
