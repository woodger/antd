// Measures the handle's hit area and connects DOM events for its tooltip.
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

/** Releases the tooltip's focus state after mouseup while leaving DOM focus in place. */
export function createSliderFocusRelease(clearFocus: () => void) {
  let scheduleRelease: (() => void) | undefined;
  let cancelRelease: (() => void) | undefined;

  /** A new focus event supersedes the deferred update already queued for the second frame. */
  function cancelPending() {
    cancelRelease?.();
    cancelRelease = undefined;
  }

  /** Listens in the handle's document and owns every frame until this connection is disposed. */
  function connect(owner: Document) {
    const view = owner.defaultView;
    if (!view) {
      return;
    }

    const firstFrames = new Set<number>();

    /** Matches the upstream mouseup frame followed by the delayed focus state update. */
    const releaseAfterMouseUp = () => {
      const firstFrame = view.requestAnimationFrame(() => {
        firstFrames.delete(firstFrame);
        cancelPending();
        const releaseFrame = view.requestAnimationFrame(() => {
          cancelRelease = undefined;
          clearFocus();
        });
        cancelRelease = () => view.cancelAnimationFrame(releaseFrame);
      });
      firstFrames.add(firstFrame);
    };

    scheduleRelease = releaseAfterMouseUp;
    owner.addEventListener('mouseup', releaseAfterMouseUp);
    return () => {
      owner.removeEventListener('mouseup', releaseAfterMouseUp);
      scheduleRelease = undefined;
      for (const frame of firstFrames) view.cancelAnimationFrame(frame);
      firstFrames.clear();
      cancelPending();
    };
  }

  return {
    connect,
    cancelPending,
    /** Uses the same frames when a finished mouse drag suppresses mouseup. */
    schedule: () => scheduleRelease?.()
  };
}
