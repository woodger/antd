// Registers the current click owner without rebinding the surface when the listener changes.
import { observePopupClick, type PopupClickObserver } from './popup-ownership.dom';

/** Captures the owner and listener while the native click is still on its way to the content. */
export function usePopupClick(
  getSurface: () => HTMLElement | undefined,
  getListener: PopupClickObserver
) {
  const observing = $derived(Boolean(getListener()));

  $effect(() => {
    const surface = getSurface();
    if (surface && observing) {
      return observePopupClick(surface, getListener);
    }
  });
}
