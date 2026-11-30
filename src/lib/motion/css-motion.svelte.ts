// Connects visibility to CSSMotion and commits pending markup before DOM measurements.
import { flushSync, untrack } from 'svelte';
import { createCssMotion, type CssMotionInput, type CssMotionState } from './css-motion.dom';
import type { CssMotionEvent } from './css-motion.types';

/** Runs one motion controller per mounted owner. SSR renders only the stable state. */
export function useCssMotion<Element extends HTMLElement>(
  getOwner: () => HTMLElement | undefined,
  getElement: () => Element | undefined,
  getInput: () => CssMotionInput<Element>
) {
  let runtime = $state.raw<ReturnType<typeof createCssMotion<Element>>>();
  let state = $state.raw<CssMotionState>({});

  $effect(() => {
    const view = getOwner()?.ownerDocument.defaultView;
    if (!view) {
      return;
    }

    const controller = createCssMotion(view, getElement, (next, commit) => {
      if (commit) {
        flushSync(() => { state = next; });
      }
      else {
        state = next;
      }
    });
    runtime = controller;
    return () => controller.destroy();
  });

  $effect.pre(() => {
    const controller = runtime;
    const next = getInput();
    untrack(() => controller?.sync(next));
  });

  return {
    // Lets markup retain the outgoing surface during the same visibility update.
    get state() { return state; },
    // The controller checks the target and the active phase before settling.
    end(event: CssMotionEvent) { runtime?.end(event); }
  };
}
