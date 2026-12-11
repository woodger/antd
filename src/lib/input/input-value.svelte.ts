// Tracks the accepted local draft when Svelte replaces the bindable prop's shadow.
import { untrack } from 'svelte';

/** Retains local drafts and uses the initial default until the owner or an edit supplies a value. */
export function createInputValue(
  readValue: () => string | undefined,
  readOwnerValue: () => string | undefined,
  writeValue: (value: string | undefined) => void,
  defaultValue?: string
) {
  let initialText = $state(untrack(() => readOwnerValue() === undefined ? defaultValue : undefined));
  let draft = $state<string>();

  $effect.pre(() => {
    if (readOwnerValue() !== undefined) {
      initialText = undefined;
      draft = undefined;
    }
  });

  return {
    /** Uses the value or the most recent local fallback while the field is uncontrolled. */
    get current() {
      return readValue() ?? (readOwnerValue() === undefined ? draft ?? initialText : undefined);
    },
    /** Records an edit after the binding setter has accepted it. */
    update(next: string | undefined) {
      initialText = undefined;
      writeValue(next);
      draft = untrack(() => readOwnerValue() === undefined && readValue() === next ? next : undefined);
    }
  };
}
