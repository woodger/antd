// Tracks owner and local visibility without replaying a trigger request when control is released.
import { untrack } from 'svelte';

/** Reads the initial default once and follows later changes to the owner's value. */
export function createPopupOpenState(
  readOpen: () => boolean | undefined, defaultOpen: boolean, prepareOnRelease?: () => void
) {
  let lastControlledOpen = untrack(readOpen);
  let localOpen = $state(defaultOpen);
  const value = $derived.by(() => {
    const controlledOpen = readOpen();
    return controlledOpen === undefined ? localOpen : controlledOpen ?? defaultOpen;
  });

  $effect.pre(() => {
    const next = readOpen();
    if (next === lastControlledOpen) {
      return;
    }

    // A lazy owner can retain the previously prepared fallback content while staying hidden.
    if (next === undefined && prepareOnRelease && untrack(() => localOpen)) {
      untrack(prepareOnRelease);
    }
    localOpen = next ?? false;
    lastControlledOpen = next;
  });

  return {
    /** The owner's value takes precedence while it is supplied. */
    get value() { return value; },
    /** Позволяет учесть смену внутреннего состояния при заданном владельцем open. */
    get localOpen() { return localOpen; },
    /** Stores the request before the component calls its binding or listener. */
    setLocal(next: boolean) { localOpen = next; }
  };
}
