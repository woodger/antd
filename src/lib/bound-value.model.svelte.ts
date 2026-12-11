// Keeps the supplied value authoritative and records accepted changes to local state.
import { untrack } from 'svelte';

interface BoundValueOptions<Value> {
  initialValue: Value | undefined;
  readProvided: () => Value | undefined;
  readBinding: () => Value | undefined;
  writeBinding: (value: Value) => void;
  isActive: () => boolean;
}

/** Drops the local fallback while the owner supplies a value. Undefined releases control. */
export function createBoundValue<Value>(options: BoundValueOptions<Value>) {
  let local = $state.raw(untrack(() => options.readProvided() === undefined
    ? options.initialValue : undefined));
  const value = $derived.by(() => {
    const provided = options.readProvided();
    return provided === undefined ? local : provided;
  });

  $effect.pre(() => {
    if (options.readProvided() !== undefined) {
      local = undefined;
    }
  });

  return {
    /** Reads the current owner's value or the last accepted local value. */
    get value() { return value; },
    /** Sends the binding write before persisting an accepted local change. */
    set(next: Value) {
      // A pending action can finish writing to its owner after component removal.
      const wasLocal = options.isActive() && options.readProvided() === undefined;
      if (wasLocal) {
        // Settle a pending prop update before overriding Svelte's local bindable value.
        untrack(options.readBinding);
      }

      options.writeBinding(next);
      if (!wasLocal || !options.isActive() || options.readProvided() !== undefined) {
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
