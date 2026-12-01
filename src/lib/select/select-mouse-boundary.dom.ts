/** Select's public hover boundary excludes its popup wherever the popup is mounted. */
import { on } from 'svelte/events';

type MouseListener = (event: MouseEvent) => void;
type MouseBoundaryType = 'mouseenter' | 'mouseleave';

/** Expose the boundary event name while forwarding DOM state and cancellation to the original. */
function boundaryEvent(original: MouseEvent, type: MouseBoundaryType): MouseEvent {
  const adapted = new Proxy(original, {
    /** DOM getters and methods require the original event as their receiver. */
    get(event, key) {
      if (key === 'type') {
        return type;
      }
      const value: unknown = Reflect.get(event, key, event);
      return typeof value === 'function' && key !== 'constructor' ? value.bind(event) : value;
    }
  });
  return adapted;
}

/** Observe selector entry and exit without changing native mouseenter and mouseleave listeners. */
export function connectSelectMouseBoundary(
  root: Element,
  readPopup: () => HTMLElement | undefined,
  enter: MouseListener | undefined,
  leave: MouseListener | undefined
) {
  const view = root.ownerDocument.defaultView;

  /** An option in a locally mounted popup belongs to the popup's own boundary. */
  function isInSelector(target: EventTarget | null, popup: HTMLElement | undefined) {
    return Boolean(view && target instanceof view.Node && root.contains(target)
      && !popup?.contains(target));
  }

  /** A bubbling over or out observes the boundary even between descendants of the root. */
  function notify(event: Event) {
    if (!view || !(event instanceof view.MouseEvent)) {
      return;
    }
    const entering = event.type === 'mouseover';
    const listener = entering ? enter : leave;
    if (!listener || !root.isConnected) {
      return;
    }

    const popup = readPopup();
    if (popup && event.composedPath().includes(popup)) {
      return;
    }
    if (isInSelector(event.relatedTarget, popup)) {
      return;
    }

    const type = entering ? 'mouseenter' : 'mouseleave';
    const boundary = boundaryEvent(event, type);
    listener(boundary);
  }

  const removeEnter = enter ? on(root, 'mouseover', notify) : undefined;
  const removeLeave = leave ? on(root, 'mouseout', notify) : undefined;

  /** Release listeners when the selector root or its callbacks change. */
  return function disconnect() {
    removeEnter?.();
    removeLeave?.();
  };
}
