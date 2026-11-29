// The arrow and narrow range panel follow the active field. Offset math follows rc-picker
// 1.12.2 PickerInput/Popup (MIT, vendor/LICENSE.rc-picker).
/** Retains the range offsets for the lifetime of the visible panel. */
export function connectRangePickerPopup(
  root: HTMLElement,
  wrapper: HTMLElement,
  container: HTMLElement,
  arrow: HTMLElement,
  activeField: () => HTMLElement | undefined,
  rtl: () => boolean,
  onPosition: (arrow: number, offset: number) => void
) {
  const view = root.ownerDocument.defaultView!;
  let frame = 0;
  let disposed = false;
  let previous = '';

  /** Schedules measurements while the selector and panel share this connection. */
  function update() {
    if (disposed) {
      return;
    }

    measure();
    frame = view.requestAnimationFrame(update);
  }

  /** Uses the painted panel width reported by rc-resize-observer, and the arrow's local width. */
  function measure() {
    const field = activeField();
    if (!field) return;

    const bounds = wrapper.getBoundingClientRect();
    if (!bounds.height || bounds.right < 0) return;

    const input = field.getBoundingClientRect();
    const panelWidth = Math.floor(container.getBoundingClientRect().width);
    const arrowWidth = arrow.offsetWidth;
    const selectorWidth = root.getBoundingClientRect().width;
    const rightToLeft = rtl();
    const arrowLeft = (rightToLeft ? input.right - arrowWidth : input.left) - bounds.left;
    const margin = rightToLeft
      ? bounds.right - (input.right - arrowWidth + panelWidth)
      : input.left + arrowWidth - bounds.left - panelWidth;
    const offset = panelWidth && panelWidth < selectorWidth ? Math.max(0, margin) : 0;
    const signature = `${arrowLeft}:${offset}`;

    if (signature !== previous) {
      previous = signature;
      onPosition(arrowLeft, offset);
    }
  }

  update();

  /** Releases the pending measurement before a keyed container replaces its panel. */
  return function disconnect() {
    disposed = true;
    view.cancelAnimationFrame(frame);
  };
}
