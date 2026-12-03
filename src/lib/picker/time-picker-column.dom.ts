// Coordinates programmatic column alignment with manual scrolling. The column owns its selection
// timer and cancels it on removal.
import type { TimePickerOption } from './time-picker.engine';

interface TimeColumnScroll {
  top?: number;
  remember(top: number): void;
}

/** After 300 ms chooses the nearest available line. With equality remains the first one. */
export function createTimeColumnScrollSelection(
  column: HTMLUListElement,
  disabled: (item: HTMLElement, index: number) => boolean,
  select: (item: HTMLElement, index: number) => void
) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Discards the pending choice when reinstalling the position or removing the column. */
  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }

  /** Restarts the wait while the manual scroll continues. */
  function schedule() {
    cancel();
    timer = setTimeout(() => {
      timer = undefined;
      const items = [...column.querySelectorAll<HTMLElement>('li')];
      const first = items[0];
      if (!first) {
        return;
      }

      let minimum = Number.MAX_SAFE_INTEGER;
      let nearest = -1;
      for (const [index, item] of items.entries()) {
        if (disabled(item, index)) {
          continue;
        }

        const distance = Math.abs(item.offsetTop - first.offsetTop - column.scrollTop);
        if (distance < minimum) {
          minimum = distance;
          nearest = index;
        }
      }

      if (nearest >= 0) {
        select(items[nearest], nearest);
      }
    }, 300);
  }

  return { cancel, schedule };
}

/** Scroll alignment and delayed selection TimeColumn; each call owns listeners/raf/timer. */
export function connectTimePickerColumn(
  column: HTMLUListElement,
  selected: number | 'am' | 'pm' | null,
  options: readonly TimePickerOption[],
  changeOnScroll: () => boolean | undefined,
  onChange: (value: TimePickerOption['value']) => void,
  scroll?: TimeColumnScroll
) {
  const view = column.ownerDocument.defaultView!;
  let frame = 0;
  let scrolling = false;
  let distance: number | null = null;
  let attempts = 0;
  let disposed = false;
  let ignoredTop: number | undefined;

  const selection = createTimeColumnScrollSelection(
    column,
    (_, index) => !options[index] || options[index].disabled,
    (_, index) => onChange(options[index].value)
  );

  /** Removes the frame of alignment when the position coincides or clearing. */
  function stopScroll() {
    view.cancelAnimationFrame(frame);
    scrolling = false;
  }

  const first = column.querySelector<HTMLElement>('li');
  const target = selected === null ? null
    : column.querySelector<HTMLElement>(`[data-value="${selected}"]`);

  /** Records the actual offset so an event from alignment cannot select a row. */
  function setAlignedPosition(top: number) {
    column.scrollTop = top;
    ignoredTop = column.scrollTop;
    return ignoredTop;
  }

  /** Subdues the selected line to the top of the column while its markings are available. */
  function align() {
    stopScroll();
    if (disposed) return;

    if (scroll?.top !== undefined) {
      restoreScroll(scroll.top);
      return;
    }
    if (!first || !target) {
      return;
    }

    scrolling = true;
    attempts++;
    const targetTop = target.offsetTop - first.offsetTop;

    if (target.offsetTop === 0 && target !== first || !column.getClientRects().length) {
      if (attempts <= 5) frame = view.requestAnimationFrame(align);
      return;
    }

    const next = column.scrollTop + (targetTop - column.scrollTop) / 3;
    const nextDistance = Math.abs(targetTop - next);

    if (distance !== null && distance < nextDistance) {
      stopScroll();
      return;
    }

    distance = nextDistance;

    if (nextDistance <= 1) {
      setAlignedPosition(targetTop);
      stopScroll();
      return;
    }

    setAlignedPosition(next);
    frame = view.requestAnimationFrame(align);
  }

  /** Reapplies the saved offset once the column can be laid out. */
  function restoreScroll(top: number) {
    if (!column.getClientRects().length) {
      if (++attempts <= 5) frame = view.requestAnimationFrame(align);
      return;
    }

    const restoredTop = setAlignedPosition(top);
    scroll?.remember(restoredTop);
  }

  /** Ignores an event from alignment or from the position captured on close. */
  function handleScroll() {
    const top = column.scrollTop;
    if (scroll && column.getClientRects().length) scroll.remember(top);
    const unchanged = ignoredTop === top;
    if (!unchanged) ignoredTop = undefined;
    if (scrolling || unchanged || !changeOnScroll()) {
      selection.cancel();
      return;
    }

    selection.schedule();
  }

  column.addEventListener('scroll', handleScroll);
  align();

  /** Cancels the closing session's selection and marks its last position as handled. */
  function pauseSelection() {
    selection.cancel();
    ignoredTop = column.scrollTop;
  }

  /** Removes the handler and cancels the delayed operations when the column is changed. */
  function disconnect() {
    disposed = true;
    stopScroll();
    selection.cancel();
    column.removeEventListener('scroll', handleScroll);
  }

  return { disconnect, pauseSelection };
}
