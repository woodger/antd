// Resolves Tooltip observers against a visual handle while Slider keeps the native range input.
// A physical press belongs to the handle or the track at its start, before the value can move it.
import { withEventCurrentTarget } from '../event-target.dom';
import type { PopupTriggerListeners } from '../popup/popup-trigger-events.model.svelte';
import type { PopupTriggerEvents } from '../popup/popup-trigger.types';
import { sliderHandleContains } from './slider-handle.dom';

type InputEvent<T extends Event> = T & { currentTarget: HTMLInputElement; };
type SelectCallback<T extends Event> = (
  callbacks: PopupTriggerEvents
) => ((event: InputEvent<T>) => void) | undefined;

/** Связывает обновления одного Slider с хостами всех его смонтированных подсказок. */
export function createSliderTooltipHosts(observeInputs: () => void) {
  const observers = new Set<() => void>();

  /** Хранит обработчик в пределах времени жизни соответствующей панели. */
  function register(observer: () => void) {
    observers.add(observer);
    return () => { observers.delete(observer); };
  }

  /** Позволяет всем подсказкам увидеть разметку, которую обновил callback владельца. */
  function refreshAfterOwnerUpdate() {
    for (const observer of observers) observer();
  }

  return { observeInputs, register, refreshAfterOwnerUpdate };
}

export type SliderTooltipHosts = ReturnType<typeof createSliderTooltipHosts>;

/** Restores the outside press for a native range gesture that replaces mousedown. */
export function isSliderRangeOutsidePress(event: PointerEvent): boolean {
  if (!event.isTrusted || !event.isPrimary) {
    return false;
  }

  const target = event.composedPath()[0];
  if (!(target instanceof Element)) {
    return false;
  }

  const range = target.closest('[data-ant-slider-range]');
  const popup = target.closest('[popover]');
  if (!range || popup && range.contains(popup)) {
    return false;
  }

  if (target instanceof HTMLInputElement && target.classList.contains('slider-range-input')) {
    // A thumb tap already has its own touch action. A rail press has no Tooltip trigger.
    return event.pointerType !== 'touch' && !target.disabled;
  }

  return true;
}

/** Tracks compatibility mouse events independently of the Slider's open and drag state. */
export function createSliderTooltipEvents(
  input: HTMLInputElement,
  readHandle: () => HTMLElement | undefined,
  readListeners: () => PopupTriggerListeners | undefined,
  fullInput: boolean,
  afterOwnerEvent: () => void
) {
  let mouseInside = false;
  let press: { pointerId: number; onHandle: boolean; } | undefined;

  /** Converts a native event point to the hit area used by the rendered thumb. */
  function hitsHandle(event: Pick<MouseEvent, 'clientX' | 'clientY'>) {
    const handle = readHandle();
    return Boolean(handle && sliderHandleContains(handle, { x: event.clientX, y: event.clientY }));
  }

  /** Saves the thumb hit before a native track press updates the value. */
  function rememberPress(event: PointerEvent) {
    if (!event.isPrimary) return;

    const onHandle = fullInput ? hitsHandle(event) : event.composedPath().includes(input);
    press = { pointerId: event.pointerId, onHandle };
  }

  /** A canceled pointer sequence cannot supply a later compatibility click. */
  function cancelPress(event: PointerEvent) {
    if (press?.pointerId === event.pointerId) press = undefined;
  }

  /** Uses the original hit for trusted compatibility events that follow the press. */
  function fromPress(event: MouseEvent) {
    if (!event.isTrusted) return true;

    const previous = press && (!('pointerId' in event)
      || event.pointerId === press.pointerId) ? press : undefined;
    if (event.type === 'click') press = undefined;

    if (event.type === 'click' && event.detail === 0
      || event.type === 'contextmenu' && event.button === 0) {
      return true;
    }
    return previous?.onHandle ?? (!fullInput || hitsHandle(event));
  }

  /** Touch events address the native thumb using the contact point on a full-track input. */
  function fromContact(event: TouchEvent) {
    if (!fullInput || !event.isTrusted) return true;

    return Array.from(event.changedTouches).some(hitsHandle);
  }

  /** Retains the listener and native input before a visibility callback can change either. */
  function prepare<T extends Event>(event: T, select: SelectCallback<T>) {
    const current = readListeners();
    if (!current) return undefined;
    const callback = select(current.callbacks);
    if (!callback) return undefined;

    return () => {
      withEventCurrentTarget(event, input, native => {
        callback.call(current.receiver, native);
      });
      afterOwnerEvent();
    };
  }

  /** Delivers a changed mouse boundary, including movement from the track onto a single thumb. */
  function prepareHover(event: MouseEvent, next: boolean) {
    if (next === mouseInside) return undefined;

    mouseInside = next;
    return prepare(event, next ? value => value.onMouseEnter : value => value.onMouseLeave);
  }

  /** Reuses the previous pointer measurement when the matching mouse event follows it. */
  function prepareTrackHover(event: MouseEvent, measured?: boolean) {
    if (event.type === 'mouseleave') return prepareHover(event, false);

    return prepareHover(event, measured ?? hitsHandle(event));
  }

  /** Routes a press to the originating thumb before running its action and observer. */
  function forward<T extends Event>(
    select: SelectCallback<T>, action?: (event: T) => void, matches?: (event: T) => boolean
  ) {
    return (event: T) => {
      if (matches && !matches(event)) {
        return;
      }

      const notify = prepare(event, select);
      action?.(event);
      notify?.();
    };
  }

  return { rememberPress, cancelPress, fromPress, fromContact, prepareHover, prepareTrackHover, forward };
}
