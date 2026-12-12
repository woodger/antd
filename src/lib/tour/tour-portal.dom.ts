// Tours in a window share one Escape scope. Registrations release their listeners with the last
// owner.

export { connectPopupPortal as connectTourPortal } from '../popup/popup-portal.dom';

interface EscapeScope {
  callbacks: ((event: KeyboardEvent) => void)[];
  compositionEnded: number;
  keydown: (event: KeyboardEvent) => void;
  compositionend: () => void;
}
const escapeScopes = new WeakMap<Window, EscapeScope>();

// Share Escape handling between tours in the same window until the last scope leaves.
export function connectTourEscape(view: Window, callback: (event: KeyboardEvent) => void) {
  let scope = escapeScopes.get(view);
  if (!scope) {
    const state: EscapeScope = {
      callbacks: [],
      compositionEnded: 0,
      // Dispatch Escape to the active tour while respecting composition.
      keydown(event) {
        if (event.key !== 'Escape' || event.isComposing
          || Date.now() - state.compositionEnded < 200) {
          return;
        }
        for (const handler of [...state.callbacks].reverse()) handler(event);
      },
      // End the composition guard for this window.
      compositionend() {
        state.compositionEnded = Date.now();
      }
    };
    scope = state;
    escapeScopes.set(view, scope);
  }
  if (!scope.callbacks.length) {
    view.addEventListener('keydown', scope.keydown);
    view.addEventListener('compositionend', scope.compositionend);
  }
  scope.callbacks.push(callback);
  // Remove this tour and release the window listeners when the stack empties.
  return () => {
    const index = scope.callbacks.indexOf(callback);
    if (index !== -1) scope.callbacks.splice(index, 1);
    if (!scope.callbacks.length) {
      view.removeEventListener('keydown', scope.keydown);
      view.removeEventListener('compositionend', scope.compositionend);
    }
  };
}
