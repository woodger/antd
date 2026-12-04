// Resolves popup content and closed-state retention for the hierarchical selectors.
import type { Snippet } from 'svelte';
import type { SelectPopupOverride } from './select.types';

/** Evaluates a producer before mounting its content and preserves the live Snippet contract. */
export function resolveSelectPopupOverride(renderer: SelectPopupOverride | undefined, origin: Snippet) {
  if (!renderer || typeof renderer === 'function') {
    return { value: renderer || origin, isolate: Boolean(renderer), cacheWhenClosed: false };
  }

  return { value: renderer.render(origin), isolate: true, cacheWhenClosed: true };
}
