// Tracks Button's actual text content for autoInsertSpace. Observation belongs to the current DOM
// node.
import { buttonTwoCN } from './button.engine';

// Observes text mutations and publishes the initial state immediately for the first render.
export function connectButtonText(
  content: HTMLElement,
  getEnabled: () => boolean,
  notify: (twoCN: boolean) => void
) {
  let active = true;
  // The caller measures one authored Snippet, which may render several sibling nodes.
  const refresh = () => {
    if (!active) {
      return;
    }
    notify(getEnabled() && buttonTwoCN(content.textContent ?? ''));
  };
  const observer = new content.ownerDocument.defaultView!.MutationObserver(refresh);
  observer.observe(content, { childList: true, subtree: true, characterData: true });
  refresh();
  return {
    refresh,
    // Disconnects observation and blocks publication of already queued updates.
    destroy() {
      active = false;
      observer.disconnect();
    }
  };
}
