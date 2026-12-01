// Coordinates panel date notifications with synchronous changes to the picker owner.
export type PickerPanelUpdateSource = 'reset' | 'panel';

/** Keeps pending resets local to the mounted picker. */
export function createPickerPanelUpdates(isMounted: () => boolean) {
  let pendingResets: (() => void)[] | undefined;

  /** Releases resets after the owner can replace props or remove the picker. */
  function deferResets<Result>(update: () => Result): Result {
    const previous = pendingResets;
    const resets: (() => void)[] = [];
    pendingResets = resets;
    let result: Result;
    try {
      result = update();
    }
    finally {
      pendingResets = previous;
    }

    for (const reset of resets) {
      if (!isMounted()) break;
      reset();
    }
    return result;
  }

  /** Applies a reset with the props of the active owner. */
  function reset(update: () => void) {
    if (pendingResets) {
      pendingResets.push(update);
    }
    else {
      update();
    }
  }

  return { deferResets, reset };
}
