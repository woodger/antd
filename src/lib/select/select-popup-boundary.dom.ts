// Keeps native focus changes on the popup shell separate from presses in its content.
import { on } from 'svelte/events';
import { getPopupActiveElement } from '../popup/popup.dom';

/** Checks both DOM regions of a selector, including a popup mounted in a different root. */
export function hasSelectOwnedFocus(selector: Element, popup?: HTMLElement) {
  const active = getPopupActiveElement(selector);
  if (active && selector.contains(active)) {
    return true;
  }

  const popupActive = popup && getPopupActiveElement(popup);
  return Boolean(popupActive && popup?.contains(popupActive));
}

type PopupPressRegion = 'padding' | 'content';

/** Tracks the popup region through the native blur caused by its mousedown. */
export function connectSelectPopupPress(
  surface: HTMLElement,
  preserveFocus: (event: MouseEvent) => void,
  reportPress: (event: MouseEvent) => void
) {
  let region: PopupPressRegion | undefined;
  let clearTask: ReturnType<typeof setTimeout> | undefined;
  let disconnected = false;

  /** Focus changes in later interactions belong to their own event. */
  function clearPress() {
    clearTimeout(clearTask);
    clearTask = undefined;
    region = undefined;
  }

  /** Keeps the gesture available while the browser performs its focus action. */
  function recordPress(targetRegion: PopupPressRegion) {
    clearPress();
    region = targetRegion;
    clearTask = setTimeout(clearPress, 0);
  }

  /** Only the content may cancel the focus action of its mousedown. */
  function capture(event: MouseEvent) {
    if (event.target === surface) {
      recordPress('padding');
    }
    else {
      preserveFocus(event);
    }
  }

  /** Only an uncanceled content press can explain the upcoming native blur. */
  function notify(event: MouseEvent) {
    if (event.target === surface) {
      return;
    }

    reportPress(event);
    if (!event.defaultPrevented && !disconnected && surface.isConnected) {
      recordPress('content');
    }
  }

  const removeCapture = on(surface, 'mousedown', capture, { capture: true });
  const removePress = on(surface, 'mousedown', notify);

  /** Identifies the press only while the same popup owns the blur. */
  function pressRegion(popup: HTMLElement | undefined) {
    return popup === surface ? region : undefined;
  }

  /** Retargeting clears the gesture along with the old popup's listeners. */
  function disconnect() {
    disconnected = true;
    removePress();
    removeCapture();
    clearPress();
  }

  return { pressRegion, disconnect };
}
