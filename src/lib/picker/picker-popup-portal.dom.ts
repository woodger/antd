// Measures the rc-picker popup in its containing block while keeping live content in the top layer.
import { readPopupCSSZoom, readPopupPortalScale } from '../popup/popup-geometry.dom';
import { createPopupPortalFit } from '../popup/popup-portal-fit.dom';
import { createPopupPortalProjection } from '../popup/popup-portal-projection.dom';
import type { getPopupPosition, PopupSurfaceGeometry } from '../popup/popup-position.engine';

export const pickerPopupAnchorWidth = '--ant-picker-popup-anchor-width';
export const pickerPopupViewportWidth = '--ant-picker-popup-max-width';
export const pickerPopupDocumentScroll = 'data-picker-document-scroll';

/** Detects when the document portal has its own zoom or transformed coordinate plane. */
function requiresDocumentPlane(
  body: HTMLElement, root: HTMLElement, view: NonNullable<Document['defaultView']>
) {
  const bodyStyle = view.getComputedStyle(body);
  if (readPopupCSSZoom(body, bodyStyle, view) !== 1) {
    return true;
  }

  return [bodyStyle, view.getComputedStyle(root)].some(style =>
    [style.transform, style.translate, style.rotate, style.scale, style.perspective]
      .some(value => value && value !== 'none'));
}

/** Reuses the portal's used width, including the selector stretch in local CSS units. */
export function createPickerPopupPortal(
  popup: HTMLElement,
  getTarget: () => HTMLElement | ShadowRoot | undefined,
  getAuthoredStyle: () => string | undefined,
  canProject: () => boolean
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

  /** Measures the resolved portal or the source's default body with the live popup left in place. */
  function measure(
    anchorWidth: number,
    align: (surface: PopupSurfaceGeometry) => ReturnType<typeof getPopupPosition>
  ) {
    if (!view) return;
    const container = getTarget();
    if (container && popup.parentNode !== container) return;
    const target = container ?? body;
    if (previousTarget !== target) {
      previousTarget = target;
      scaleX = 1;
    }

    const style = view.getComputedStyle(popup);
    const zoom = readPopupCSSZoom(popup, style, view);
    const documentPortal = target === body || target === documentElement;
    let transformed: boolean;
    if (documentPortal) {
      transformed = zoom !== 1 || requiresDocumentPlane(body, documentElement, view);
      if (!transformed) return;
    }
    else {
      const scale = readPopupPortalScale(popup, view);
      transformed = zoom !== 1 || !scale || scale.some(value => value !== 1);
    }

    if (!canProject()) return;

    if (!measurePlane) {
      const fit = createPopupPortalFit(
        popup, view, prepareSizing, () => popup.hasAttribute(pickerPopupDocumentScroll)
      );
      measurePlane = createPopupPortalProjection(popup, getAuthoredStyle, 'absolute', fit);
    }
    minimumWidth = anchorWidth / scaleX;
    const probeTarget = container ? undefined : body;
    let plane = measurePlane(style, zoom, align, !transformed, probeTarget);
    if (plane && scaleX !== plane.scaleX) {
      // Stretch can itself change the measured scale in a perspective plane.
      scaleX = plane.scaleX;
      minimumWidth = anchorWidth / scaleX;
      plane = measurePlane(style, zoom, align, !transformed, probeTarget);
    }

    return { plane, zoom };
  }
}
