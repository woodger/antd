/** Keeps a held Backspace from moving directly from the search text to selected tags. */
export function createSelectSearchKeyLock() {
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Cancel the quiet period when the selector is destroyed. */
  function clear() {
    clearTimeout(timer);
    timer = undefined;
  }

  /** Read the prior lock and extend it after any key while editing or within the quiet period. */
  function observe(hasSearch: boolean) {
    const wasLocked = timer !== undefined;
    if (wasLocked || hasSearch) {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
      }, 250);
    }
    return wasLocked;
  }

  return { observe, clear };
}
