// Masonry tracks live cell measurements and selection across keyed updates. Column assignment uses
// the measured data independently of DOM registration.

import { equalMasonryData, type MasonryHeight } from './masonry.engine';
import type { MasonryItemType, MasonryKey } from './masonry.types';

/**
 * React preserves focus/selection around DOM commit; the image is needed before the new keyed list
 * is recorded.
 */
export function captureMasonryFocus(root: HTMLDivElement) {
  const focused = root.ownerDocument.activeElement;

  if (!(focused instanceof HTMLElement) || !root.contains(focused)) {
    return undefined;
  }

  let selection: readonly [number, number, 'forward' | 'backward' | 'none'] | undefined;
  let editableSelection: readonly [Node, number, Node, number] | undefined;

  if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) {
    const { selectionStart, selectionEnd, selectionDirection } = focused;

    if (selectionStart !== null && selectionEnd !== null)
      selection = [selectionStart, selectionEnd, selectionDirection ?? 'none'];
  }
  else if (focused.contentEditable === 'true') {
    const range = root.ownerDocument.defaultView!.getSelection();

    if (range?.anchorNode && range.focusNode && focused.contains(range.anchorNode)
      && focused.contains(range.focusNode)) {
      editableSelection = [
        range.anchorNode,
        range.anchorOffset,
        range.focusNode,
        range.focusOffset
      ];
    }
  }

  // Restore focus and selection only for the surviving element in this layout.
  return () => {
    if (!root.isConnected || !focused.isConnected || !root.contains(focused)) {
      return;
    }
    if (root.ownerDocument.activeElement !== root.ownerDocument.body) {
      return;
    }
    if (!focused.getClientRects().length || focused.matches(':disabled') || focused.closest('[inert]')) {
      return;
    }
    if (root.ownerDocument.defaultView!.getComputedStyle(focused).visibility !== 'visible') {
      return;
    }

    focused.focus({ preventScroll: true });

    if (selection && (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement)
      && focused.selectionStart !== null) {
      focused.setSelectionRange(...selection);
    }

    if (editableSelection) {
      const [anchor, anchorOffset, end, endOffset] = editableSelection;

      if (focused.contains(anchor) && focused.contains(end)) {
        // Clamp selection endpoints to the length of the updated node.
        const limit = (node: Node, offset: number) => Math.min(
          offset,
          node.nodeType === 3 ? node.nodeValue?.length ?? 0 : node.childNodes.length
        );

        root.ownerDocument.defaultView!.getSelection()?.setBaseAndExtent(
          anchor,
          limit(anchor, anchorOffset),
          end,
          limit(end, endOffset)
        );
      }
    }
  };
}

// Track measured cell sizes and schedule column layout in the root's document.
export function createMasonryRuntime<Data>(
  root: HTMLDivElement,
  publish: (heights: MasonryHeight[]) => void
) {
  const view = root.ownerDocument.defaultView!;
  const elements = new Map<MasonryKey, HTMLDivElement>();
  const observed = new Set<HTMLElement>();
  const sizes = new WeakMap<HTMLElement, readonly number[]>();
  let items: MasonryItemType<Data>[] = [];
  let snapshot: MasonryHeight[] = [];
  let fresh = false;
  let columns: number | undefined;
  let active = true;
  let frame: number | undefined;

  // Read the currently registered items for the next layout pass.
  function collect() {
    if (!active) {
      return;
    }

    if (frame !== undefined)
      view.cancelAnimationFrame(frame);

    frame = view.requestAnimationFrame(() => {
      frame = undefined;

      if (!active) {
        return;
      }

      const next = items.map<MasonryHeight>((item, index) => {
        const key = item.key ?? index;
        const element = elements.get(key);
        const height = element?.getBoundingClientRect().height ?? 0;
        return [key, height, item.column];
      });

      if (!equalMasonryData(snapshot, next)) {
        snapshot = next;
        publish(next);
      }
    });
  }

  const observer = new view.ResizeObserver(entries => {
    for (const entry of entries) {
      const target = entry.target as HTMLElement;

      if (!active || !observed.has(target)) continue;

      const rect = target.getBoundingClientRect();
      const size = [
        Math.floor(rect.width),
        Math.floor(rect.height),
        target.offsetWidth,
        target.offsetHeight
      ];

      // As the ResizeObserver benchmark: rounded rect and offset sizes, then delayed callback.
      if (!equalMasonryData(sizes.get(target), size)) {
        sizes.set(target, size);
        void Promise.resolve().then(collect);
      }
    }
  });

  // Refresh size observation for the elements that still participate in layout.
  function observe() {
    if (!active) {
      return;
    }

    const targets = new Set<HTMLElement>([root]);

    if (fresh) {
      for (const element of elements.values())
        targets.add(element);
    }

    for (const target of observed) {
      if (!targets.has(target)) {
        observer.unobserve(target);
        observed.delete(target);
        sizes.delete(target);
      }
    }

    for (const target of targets) {
      if (!observed.has(target)) {
        observed.add(target);
        observer.observe(target);
      }
    }
  }

  root.addEventListener('load', collect, true);
  root.addEventListener('error', collect, true);
  observe();

  return {
    collect,
    // Reconcile item data before scheduling another measurement.
    configure(nextItems: MasonryItemType<Data>[], nextFresh: boolean, nextColumns: number) {
      if (!active) {
        return;
      }

      const changed = items !== nextItems || columns !== nextColumns;
      items = nextItems;
      fresh = nextFresh;
      columns = nextColumns;
      observe();

      if (changed)
        collect();
    },
    // Associate the current DOM element with its layout key until cleanup.
    register(key: MasonryKey, element: HTMLDivElement) {
      if (!active) {
        // A skipped registration owns no element to remove.
        return () => {};
      }

      elements.set(key, element);
      observe();

      // A stale attachment must not unregister its replacement.
      return () => {
        if (elements.get(key) === element) {
          elements.delete(key);
          observe();
        }
      };
    },
    // Release layout observers and prevent queued work from publishing measurements.
    destroy() {
      active = false;
      observer.disconnect();
      observed.clear();
      elements.clear();
      root.removeEventListener('load', collect, true);
      root.removeEventListener('error', collect, true);

      if (frame !== undefined)
        view.cancelAnimationFrame(frame);
    }
  };
}

/** Steps CSSMotion 1.3.3: start, two RAF, active, own transition/animation end. */
export function createMasonryMotion(
  node: HTMLDivElement,
  publish: (className: string) => void,
  remove: () => void
) {
  const view = node.ownerDocument.defaultView!;
  const name = 'ant-masonry-item-fade';
  let previous: boolean | undefined;
  let visible = true;
  let status: 'appear' | 'enter' | 'leave' | undefined;
  let activated = false;
  let frame: number | undefined;
  let active = true;

  // Discard pending motion callbacks before starting another transition.
  function cancel() {
    if (frame !== undefined)
      view.cancelAnimationFrame(frame);

    frame = undefined;
  }

  // Complete the active transition once, regardless of the completion signal.
  function handleEnd(event?: Event) {
    if (!active || !status || !activated || event && event.target !== node) {
      return;
    }

    cancel();
    status = undefined;
    publish('');

    if (!visible)
      remove();
  }

  node.addEventListener('transitionend', handleEnd);
  node.addEventListener('animationend', handleEnd);

  return {
    // Reconcile requested visibility with the current motion preference.
    sync(next: boolean, motionEnabled = true) {
      if (!active || previous === next && (motionEnabled || status === undefined)) {
        return;
      }

      cancel();
      visible = next;
      const first = previous === undefined;
      previous = next;
      activated = false;

      if (!motionEnabled) {
        status = undefined;
        publish('');
        if (!next) remove();
        return;
      }

      status = next ? first ? 'appear' : 'enter' : 'leave';
      publish(`${name}-${status} ${name}-${status}-start ${name}`);
      frame = view.requestAnimationFrame(() => {
        if (!active || !status) {
          return;
        }

        frame = view.requestAnimationFrame(() => {
          frame = undefined;

          if (!active || !status) {
            return;
          }

          activated = true;
          publish(`${name}-${status} ${name}-${status}-active ${name}`);
          // After flush/paint CSS without animation will not send an end event.
          frame = view.requestAnimationFrame(() => {
            frame = undefined;
            if (!active || !status) {
              return;
            }

            const pending = node.getAnimations().some(animation =>
              animation.playState !== 'finished' && animation.playState !== 'idle'
            );
            if (!pending) handleEnd();
          });
        });
      });
    },
    // Stop tracking motion when the item leaves the layout.
    destroy() {
      active = false;
      cancel();
      node.removeEventListener('transitionend', handleEnd);
      node.removeEventListener('animationend', handleEnd);
    }
  };
}
