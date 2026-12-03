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

/** Tracks shell mousedown through its native blur and reports presses from the content. */
export function connectSelectPopupPress(
  surface: HTMLElement,
  preserveFocus: (event: MouseEvent) => void,
  reportPress: (event: MouseEvent) => void
) {
  let paddingTask: ReturnType<typeof setTimeout> | undefined;

  /** A shell press only explains focus changes in the current native event. */
  function clearPaddingPress() {
    clearTimeout(paddingTask);
    paddingTask = undefined;
  }

  /** Only the content may cancel the focus action of its mousedown. */
  function capture(event: MouseEvent) {
    if (event.target === surface) {
      clearPaddingPress();
      paddingTask = setTimeout(clearPaddingPress, 0);
    }
    else {
      preserveFocus(event);
    }
  }

  /** The public callback observes the same inner boundary as rc-select's popup wrapper. */
  function notify(event: MouseEvent) {
    if (event.target !== surface) {
      reportPress(event);
    }
  }

  const removeCapture = on(surface, 'mousedown', capture, { capture: true });
  const removePress = on(surface, 'mousedown', notify);

  /** Identifies the press only while the same popup owns the blur. */
  function isPaddingPress(popup: HTMLElement | undefined) {
    return popup === surface && paddingTask !== undefined;
  }

  /** Retargeting clears the gesture along with the old popup's listeners. */
  function disconnect() {
    removePress();
    removeCapture();
    clearPaddingPress();
  }

  return { isPaddingPress, disconnect };
}
