// Measures the visible handle and its CSS hit area behind the scalar native input.
import type { PopupPoint } from '../popup/popup-geometry.dom';

/** Uses the same half-open viewport intervals as a CSS box. */
function inAxis(point: number, start: number, size: number) {
  return start <= point && point < start + size;
}

/** Resolves the physical inset of the pseudo-element, including right-to-left placement. */
function areaOffset(start: string, end: string, available: number, size: number) {
  const leading = Number.parseFloat(start);
  if (Number.isFinite(leading)) {
    return leading;
  }

  const trailing = Number.parseFloat(end);
  return Number.isFinite(trailing) ? available - trailing - size : 0;
}

/** Reads the handle's own box first, then the themed hit area drawn by ::before. */
export function sliderHandleContains(handle: HTMLElement, { x, y }: PopupPoint) {
  const bounds = handle.getBoundingClientRect();
  if (inAxis(x, bounds.left, bounds.width) && inAxis(y, bounds.top, bounds.height)) {
    return true;
  }
  if (!bounds.width && !bounds.height && !handle.getClientRects().length) {
    return false;
  }

  const area = handle.ownerDocument.defaultView?.getComputedStyle(handle, '::before');
  if (!area || area.content === 'none' || area.content === 'normal' || area.display === 'none') {
    return false;
  }

  const width = Number.parseFloat(area.width);
  const height = Number.parseFloat(area.height);
  if (!(width > 0 && height > 0)) {
    return false;
  }

  const scaleX = handle.offsetWidth ? bounds.width / handle.offsetWidth : 1;
  const scaleY = handle.offsetHeight ? bounds.height / handle.offsetHeight : 1;
  const left = handle.clientLeft + areaOffset(area.left, area.right, handle.clientWidth, width);
  const top = handle.clientTop + areaOffset(area.top, area.bottom, handle.clientHeight, height);

  return inAxis(x, bounds.left + left * scaleX, width * scaleX)
    && inAxis(y, bounds.top + top * scaleY, height * scaleY);
}

/** Follows rendered position and size changes while a pointer stays over the native input. */
export function observeSliderHandle(handle: HTMLElement, root: HTMLElement, update: () => void) {
  const view = handle.ownerDocument.defaultView;
  if (!view) {
    return undefined;
  }

  const attributes = { attributes: true, attributeFilter: ['class', 'style'] };
  const mutations = new view.MutationObserver(update);
  mutations.observe(handle, attributes);
  mutations.observe(root, attributes);

  const resize = view.ResizeObserver ? new view.ResizeObserver(update) : undefined;
  resize?.observe(handle);
  resize?.observe(root);
  view.addEventListener('resize', update);
  view.addEventListener('scroll', update, { capture: true, passive: true });

  return () => {
    mutations.disconnect();
    resize?.disconnect();
    view.removeEventListener('resize', update);
    view.removeEventListener('scroll', update, true);
  };
}
