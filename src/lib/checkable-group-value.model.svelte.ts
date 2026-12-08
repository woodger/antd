// Keeps a checkable group's local selection independent of changes to its spread props.
import { untrack } from 'svelte';

interface CheckableGroupValueOptions<Value> {
  initialValue: Value | undefined;
  readProvided: () => Value | undefined;
  readBinding: () => Value | undefined;
  writeBinding: (value: Value) => void;
  isActive: () => boolean;
}

/** Drops the local fallback while the owner supplies a value, so release clears the group. */
export function createCheckableGroupValue<Value>(options: CheckableGroupValueOptions<Value>) {
  let local = $state.raw(untrack(() => options.readProvided() === undefined
    ? options.initialValue : undefined));
  const value = $derived(options.readProvided() ?? local);

  $effect.pre(() => {
    if (options.readProvided() !== undefined) {
      local = undefined;
    }
  });

  return {
    /** Reads the current owner's value or the last accepted local selection. */
    get value() { return value; },
    /** Sends the binding write before persisting selection in an uncontrolled group. */
    set(next: Value) {
      const wasLocal = options.readProvided() === undefined;
      options.writeBinding(next);
      if (!options.isActive() || !wasLocal || options.readProvided() !== undefined) {
        return;
      }

      // An undefined function binding can reject a defined value without taking control.
      const accepted = options.readBinding();
      if (accepted !== undefined || next === undefined) {
        local = accepted;
      }
    }
  };
}
