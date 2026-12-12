// Feedback surfaces can remove a focused control or move it outside the host. Track ownership per
// document and recover focus only when no other control has claimed it.

import { tick } from 'svelte';
import { focusAfterNotice } from './notice/notice.dom';

const focusable = 'button, input, select, textarea, a[href], summary, iframe, [tabindex], [contenteditable="true"]';

// Exclude detached, disabled and hidden controls from the recovery order.
function available(node: HTMLElement): boolean {
  return node.isConnected
    && node.tabIndex >= 0
    && !node.matches(':disabled')
    && !node.closest(
      '[inert]'
    )
    && node.getClientRects().length > 0
    && node.ownerDocument.defaultView!.getComputedStyle(
      node
    ).visibility === 'visible';
}

// Track focus owned by the host or its related surfaces until the connection is released.
export function connectFeedbackFocus(
  host: HTMLElement,
  isRelated?: (node: HTMLElement) => boolean
) {
  const document = host.ownerDocument;
  let target: HTMLElement | undefined;
  let neighbors: HTMLElement[] = [];

  // Snapshot neighbors in document order while the focused control is still connected.
  function remember() {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && (host.contains(focused) || isRelated?.(focused))) {
      target = focused;
      const dialog = host.closest<HTMLDialogElement>('dialog[open]');
      const candidates = [...(dialog ?? document).querySelectorAll<HTMLElement>(focusable)].filter(
        node => node.tabIndex >= 0 && !host.contains(node) && !isRelated?.(node)
      );
      neighbors = [
        ...candidates.filter(
          node => host.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
        ),
        ...candidates.filter(
          node => host.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING
        ).reverse(),
        ...(dialog ? [dialog] : [])
      ];
    }
    else if (focused !== document.body) {
      target = undefined;
      neighbors = [];
    }
  }

  // Let an explicit focus move win before looking inside the host or among its neighbors.
  function recover(candidates: HTMLElement[]) {
    if (document.activeElement && document.activeElement !== document.body) {
      return;
    }

    if (host.isConnected) {
      const next = [...host.querySelectorAll<HTMLElement>(focusable)].find(available);
      if (next) {
        next.focus({ preventScroll: true });
      }
      else {
        focusAfterNotice(host, true);
      }
    }
    else {
      const next = candidates.find(
        node => available(node)
          || node instanceof HTMLDialogElement
          && node.open
          && node.getClientRects().length > 0
      );
      next?.focus({ preventScroll: true });
    }
  }

  document.addEventListener('focusin', remember);
  remember();
  const observer = new host.ownerDocument.defaultView!.MutationObserver(() => {
    if (!target || host.contains(target) || isRelated?.(target) || !host.isConnected) {
      return;
    }

    const candidates = neighbors;
    target = undefined;
    neighbors = [];
    recover(candidates);
  });
  observer.observe(host, { childList: true, subtree: true });
  // Stop observing immediately and defer recovery until the owner finishes its update.
  return () => {
    document.removeEventListener('focusin', remember);
    observer.disconnect();
    const owned = Boolean(target);
    const candidates = neighbors;
    target = undefined;
    neighbors = [];
    // The owner can choose a new control after updating the data in the same tick.
    if (owned)
      void tick().then(() => recover(candidates));
  };
}
