// Input callbacks need a snapshot of the edited value while the editor keeps its live DOM state.

// Expose the requested value on a cloned event target without editing the live input.
export function inputChangeEvent<T extends HTMLInputElement | HTMLTextAreaElement>(
  event: Event,
  element: T,
  value: string
): Event & { target: T; currentTarget: T; readonly nativeEvent: Event; } {
  const target = element.cloneNode(true) as T;
  target.value = value;

  // Email and some other inputs do not support selection.
  if (typeof element.selectionStart === 'number' && typeof element.selectionEnd === 'number') {
    target.selectionStart = element.selectionStart;
    target.selectionEnd = element.selectionEnd;
  }

  target.setSelectionRange = (start, end, direction) =>
    element.setSelectionRange(start, end, direction);

  // Native Event getters require the original receiver, as opposed to React SyntheticEvent.
  return new Proxy(event, {
    // Present the edited target while retaining native event behavior for other properties.
    get(original, key) {
      if (key === 'target' || key === 'currentTarget') {
        return target;
      }
      if (key === 'type' && original.type === 'input') {
        return 'change';
      }
      if (key === 'nativeEvent') {
        return original;
      }

      const result = Reflect.get(original, key, original);

      return typeof result === 'function' ? result.bind(original) : result;
    }
  }) as Event & { target: T; currentTarget: T; readonly nativeEvent: Event; };
}
