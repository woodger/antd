// Keeps the initial placement and last committed alignment available to an authored class resolver.
import { untrack } from 'svelte';
import type { PopupSourceAlign } from './popup-position.engine';

type ClassFromAlignment = (align: PopupSourceAlign) => string;

/** Resolves classes from the retained alignment even when the popup is hidden. */
export function usePopupAlignmentClass(
  getResolver: () => ClassFromAlignment | undefined,
  getInitialAlignment?: () => PopupSourceAlign | undefined
) {
  let alignment = $state.raw<PopupSourceAlign>(untrack(() => getInitialAlignment?.() ?? {}));
  const className = $derived(getResolver()?.(alignment));

  /** Commits the resolved geometry before the next class calculation. */
  function update(next: PopupSourceAlign = {}) {
    alignment = next;
  }

  return {
    get alignment() { return alignment; },
    get className() { return className; },
    update
  };
}
