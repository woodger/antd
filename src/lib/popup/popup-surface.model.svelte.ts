// A direct popup body is mounted in the browser. Its producer can run before DOM is available.
import { resolvePopupBodyOverride } from './popup-surface.engine';
import type { PopupSurfaceOverrides } from './popup-surface.types';

/** Tracks the first show or forced render independently of the browser body mount. */
export function usePopupBodyOverride(
  getOptions: () => PopupSurfaceOverrides | undefined,
  isMounted: () => boolean,
  isRequested: () => boolean
) {
  let visited = $state(false);
  const ready = $derived(isMounted() && (isRequested() || visited));
  const current = $derived(resolvePopupBodyOverride(getOptions(), isRequested() || ready));

  $effect.pre(() => {
    if (isMounted() && isRequested()) {
      visited = true;
    }

    // The Trigger evaluates a visited popup's producer even while its displayed body is cached.
    if (ready) {
      void current;
    }
  });

  return {
    get ready() { return ready; },
    get current() { return current; }
  };
}
