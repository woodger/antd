// InputNumber adapts native focus, selection and held-button events. The numeric engine owns
// parsing, rounding and bounds.

import type { InputNumberFocusOptions, InputNumberRef } from './input-number.types';

// Apply the requested cursor position only if the field supports text selection.
export function focusInputNumber(
  input: HTMLInputElement | undefined,
  options?: InputNumberFocusOptions
) {
  if (!input) {
    return;
  }

  input.focus(options);
  if (input.selectionStart === null) {
    return;
  }

  const length = input.value.length;
  if (options?.cursor === 'start') input.setSelectionRange(0, 0);
  if (options?.cursor === 'end') input.setSelectionRange(length, length);
  if (options?.cursor === 'all') input.setSelectionRange(0, length);
}

// Expose the wrapper and cursor-aware focus while preserving native input methods.
export function createInputNumberRef(input: HTMLInputElement, root: HTMLElement): InputNumberRef {
  // Apply cursor options to the native field behind the ref.
  const focus = (options?: InputNumberFocusOptions) => focusInputNumber(input, options);

  return new Proxy(input, {
    // Expose the wrapper and custom focus while binding native methods to the input.
    get(target, property) {
      if (property === 'nativeElement') {
        return root;
      }
      if (property === 'focus') {
        return focus;
      }

      const value = Reflect.get(target, property, target);

      // DOM methods require the native receiver even when a Proxy provides the ref.
      return typeof value === 'function' ? value.bind(target) : value;
    },
    // Use the input as receiver for native property setters.
    set(target, property, value) {
      return Reflect.set(target, property, value, target);
    }
  }) as InputNumberRef;
}

// Capture the text surrounding the selection before formatting changes the input.
export function recordInputNumberCursor(input: HTMLInputElement | undefined) {
  if (!input || input.selectionStart === null || input.selectionEnd === null) {
    return;
  }

  return {
    before: input.value.substring(0, input.selectionStart),
    after: input.value.substring(input.selectionEnd),
    start: input.selectionStart
  };
}

// Recover the caret from the preserved text when formatting shifts the selection.
export function restoreInputNumberCursor(
  input: HTMLInputElement | undefined,
  cursor: ReturnType<typeof recordInputNumberCursor>
) {
  if (!input || !cursor || input.selectionStart === null) {
    return;
  }

  const value = input.value;
  let start = value.length;

  if (value.startsWith(cursor.before)) {
    start = cursor.before.length;
  }
  else if (value.endsWith(cursor.after)) {
    start = value.length - cursor.after.length;
  }
  else {
    const last = cursor.before[cursor.start - 1];
    const index = value.indexOf(last, cursor.start - 1);

    if (index !== -1) start = index + 1;
  }

  input.setSelectionRange(start, start);
}

/** Source StepHandler: immediate step, then 600ms/200ms; native buttons add a keyboard. */
export function connectInputNumberStep(element: HTMLButtonElement, onStep: () => void) {
  const document = element.ownerDocument;
  const view = document.defaultView!;
  const frames = new Set<number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pointer: number | undefined;
  let active = false;
  let alive = true;

  // Release the active press and cancel further repeat ticks.
  function stop() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pointer = undefined;
    active = false;
  }

  // Finish the current input frame before ending a held step.
  function delayedStop() {
    if (!active) {
      return;
    }

    const frame = view.requestAnimationFrame(() => {
      frames.delete(frame);
      stop();
    });
    frames.add(frame);
  }

  // Schedule another step only if the callback left the control mounted.
  function repeat() {
    onStep();
    if (alive) timer = setTimeout(repeat, 200);
  }

  // Apply the first step immediately and delay repetition until the press persists.
  function down(event: MouseEvent, pointerId?: number) {
    if (event.button !== 0 || element.disabled) {
      return;
    }

    event.preventDefault();
    stop();
    pointer = pointerId;
    active = true;
    onStep();
    if (alive) timer = setTimeout(repeat, 600);
  }

  // Leave mouse input to the compatibility mouse handler to avoid a duplicate step.
  function pointerDown(event: PointerEvent) {
    if (event.pointerType !== 'mouse') down(event, event.pointerId);
  }

  // End only the pointer session that started repetition.
  function pointerEnd(event: PointerEvent) {
    if (pointer !== undefined && event.pointerId === pointer) delayedStop();
  }

  // Ignore other pointers crossing the button during a held press.
  function pointerLeave(event: PointerEvent) {
    if (pointer === undefined || event.pointerId === pointer) delayedStop();
  }

  // Begin a mouse step without claiming a touch or pen pointer.
  function mouseDown(event: MouseEvent) {
    down(event);
  }

  // Do not interrupt a non-mouse press on a compatibility mouse event.
  function mouseUp() {
    if (pointer === undefined) delayedStop();
  }

  element.addEventListener('mousedown', mouseDown);
  element.addEventListener('pointerdown', pointerDown);
  element.addEventListener('pointerleave', pointerLeave);
  document.addEventListener('mouseup', mouseUp);
  document.addEventListener('pointerup', pointerEnd);
  document.addEventListener('pointercancel', pointerEnd);
  view.addEventListener('blur', stop);

  // Cancel both delayed stops and repeat ticks before detaching listeners.
  return () => {
    alive = false;
    stop();
    for (const frame of frames) view.cancelAnimationFrame(frame);
    element.removeEventListener('mousedown', mouseDown);
    element.removeEventListener('pointerdown', pointerDown);
    element.removeEventListener('pointerleave', pointerLeave);
    document.removeEventListener('mouseup', mouseUp);
    document.removeEventListener('pointerup', pointerEnd);
    document.removeEventListener('pointercancel', pointerEnd);
    view.removeEventListener('blur', stop);
  };
}
