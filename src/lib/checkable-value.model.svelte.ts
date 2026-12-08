// Keeps local checkable state independent of changes to the incoming props.
import { untrack } from 'svelte';

interface CheckableValueOptions<Value> {
  initialValue: Value | undefined;
  readProvided: () => Value | undefined;
  readBinding: () => Value | undefined;
  writeBinding: (value: Value) => void;
  isActive: () => boolean;
}

/** Drops the local fallback while the owner supplies a value, so release clears the selection. */
export function createCheckableValue<Value>(options: CheckableValueOptions<Value>) {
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
    /** Sends the binding write before persisting an accepted local change. */
    set(next: Value) {
      const wasLocal = options.readProvided() === undefined;
      if (wasLocal) {
        // Settle a pending prop update before overriding Svelte's local bindable value.
        untrack(options.readBinding);
      }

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
