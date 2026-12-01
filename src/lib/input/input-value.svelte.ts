// Tracks the accepted local draft when Svelte replaces the bindable prop's shadow.
import { untrack } from 'svelte';

/** Shares draft retention between a field and the Input components that delegate to it. */
export function createInputValue(
  readValue: () => string | undefined,
  readOwnerValue: () => string | undefined,
  writeValue: (value: string | undefined) => void
) {
  let draft = $state<string>();

  $effect(() => {
    if (readOwnerValue() !== undefined) draft = undefined;
  });

  return {
    /** Uses the active prop, with an accepted local draft for an absent owner value. */
    get current() {
      return readValue() ?? (readOwnerValue() === undefined ? draft : undefined);
    },
    /** Records an edit after the binding setter has accepted it. */
    update(next: string | undefined) {
      writeValue(next);
      draft = untrack(() => readOwnerValue() === undefined && readValue() === next ? next : undefined);
    }
  };
}
