// Tracks child declarations within one owner. Server order follows registration, and client
// order follows the hidden markers when a keyed block moves its existing children.
import { untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';

export interface DeclarationMarker {
  readonly marker: HTMLTemplateElement | undefined;
}

/** Registers children and limits DOM observation to their declaration container. */
export function createDeclarationRegistry<Entry extends DeclarationMarker>() {
  const entries = new SvelteSet<Entry>();
  let orderRevision = $state(0);

  /** Registers one declaration for the lifetime of its Svelte instance. */
  function add(entry: Entry) {
    untrack(() => entries.add(entry));

    /** Removes the declaration before the owner's next read. */
    return () => {
      untrack(() => entries.delete(entry));
    };
  }

  /** Refreshes order on keyed moves, which reuse the same declaration instances. */
  function observe(element: HTMLDivElement) {
    const observer = new MutationObserver(() => { orderRevision += 1; });
    observer.observe(element, { childList: true, subtree: true });

    /** Stops order updates when the declaration container is removed. */
    return () => observer.disconnect();
  }

  return {
    add,
    observe,
    /** Rereads the declarations after a move even when membership is unchanged. */
    get entries(): ReadonlySet<Entry> {
      void orderRevision;
      return entries;
    }
  };
}

/** Preserves registration order until the renderer supplies all markers. */
export function orderDeclarations<Entry extends DeclarationMarker>(entries: readonly Entry[]) {
  return entries.every(entry => entry.marker) ? entries.toSorted(compareMarkers) : entries;
}

/** Compares markers in the same DOM tree. Disconnected peers retain their order. */
function compareMarkers(left: DeclarationMarker, right: DeclarationMarker) {
  const first = left.marker;
  const second = right.marker;
  if (!first || !second) {
    return 0;
  }

  const position = first.compareDocumentPosition(second);
  if (position & Node.DOCUMENT_POSITION_DISCONNECTED) {
    return 0;
  }
  if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
    return -1;
  }
  return position & Node.DOCUMENT_POSITION_PRECEDING ? 1 : 0;
}
