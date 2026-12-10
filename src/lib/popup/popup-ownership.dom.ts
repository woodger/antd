// Tracks popup anchor ownership and delivers native clicks across separately mounted surfaces.
import { on } from 'svelte/events';

type PopupClickHandler = (event: MouseEvent) => void;
export type PopupClickObserver = (event?: MouseEvent) => PopupClickHandler | undefined;

export const popupConnections = new WeakMap<Element, { anchor: Element }>();
const popupMasks = new WeakMap<Element, () => Element | undefined>();
const observers = new WeakMap<Element, PopupClickObserver>();
const captures = new WeakMap<HTMLElement, { count: number; dispose: () => void }>();
const pendingClicks = new WeakMap<MouseEvent, Map<HTMLElement, PopupClickHandler[]>>();
let observerCount = 0;

/** Associates the mask with its popup and marks a trigger event boundary. */
export function registerPopupMask(mask: Element, getPopup: () => Element | undefined) {
  popupMasks.set(mask, getPopup);
  return () => { popupMasks.delete(mask); };
}

/** The mask is an outside press surface even when the popup is mounted inside its trigger. */
export function isPopupMaskFor(mask: Element, popup: Element) {
  return popupMasks.get(mask)?.() === popup;
}

/** Recognizes the popup surfaces through which a trigger event cannot pass. */
export function isPopupEventBoundary(element: Element) {
  return popupConnections.has(element) || popupMasks.has(element);
}

/** Shares a surface's capture listener between its positioning connection and its observer. */
export function retainPopupClickCapture(surface: HTMLElement) {
  let capture = captures.get(surface);
  if (!capture) {
    const dispose = on(surface, 'click', handleCapture, { capture: true });
    capture = { count: 0, dispose };
    captures.set(surface, capture);
  }

  const current = capture;
  current.count++;
  let retained = true;

  /** Leaves an in-flight bubble delivery intact when its surface is removed. */
  return () => {
    if (!retained) {
      return;
    }

    retained = false;
    current.count--;
    if (current.count === 0) {
      current.dispose();
      captures.delete(surface);
    }
  };

  /** The innermost registered capture boundary snapshots the whole route once. */
  function handleCapture(event: MouseEvent) {
    if (!observerCount || !event.bubbles) {
      return;
    }

    const path = event.composedPath();
    const surfaces = path.filter((target): target is HTMLElement =>
      target instanceof HTMLElement && captures.has(target)
    );
    if (surfaces[0] !== surface) {
      return;
    }

    const view = surface.ownerDocument.defaultView;
    if (!view) {
      return;
    }

    const deliveries = getPopupClickDeliveries(surfaces, new Set(path), event);
    if (!deliveries.size) {
      pendingClicks.delete(event);
      return;
    }

    pendingClicks.set(event, deliveries);
    // Stopped clicks may never reach their bubble handlers. Expire their snapshot after dispatch.
    view.setTimeout(() => {
      if (pendingClicks.get(event) === deliveries) pendingClicks.delete(event);
    }, 0);
  }
}

/** Reads the listener current at the start of each click. */
export function observePopupClick(surface: HTMLElement, observer: PopupClickObserver) {
  const dispose = retainPopupClickCapture(surface);
  if (!observers.has(surface)) observerCount++;
  observers.set(surface, observer);

  /** Drops the observer before the next click without invalidating a captured listener. */
  return () => {
    dispose();
    if (observers.get(surface) === observer) {
      observers.delete(surface);
      observerCount--;
    }
  };
}

/** Associates each listener with the native bubble boundary that reaches it. */
function getPopupClickDeliveries(
  surfaces: HTMLElement[], nativePath: ReadonlySet<EventTarget>, event: MouseEvent
) {
  const deliveries = new Map<HTMLElement, PopupClickHandler[]>();
  const visitedOwners = new Set<Element>();

  for (const surface of surfaces) {
    const listeners: PopupClickHandler[] = [];
    const direct = observers.get(surface)?.(event);
    if (direct) listeners.push(direct);

    // A connected popup may continue through its anchor to a separately mounted owner.
    let owner = popupConnections.get(surface)?.anchor;
    while (owner && !nativePath.has(owner) && !visitedOwners.has(owner)) {
      visitedOwners.add(owner);
      const notify = observers.get(owner)?.(event);
      if (notify) listeners.push(notify);
      owner = getLogicalParent(owner);
    }

    if (listeners.length) deliveries.set(surface, listeners);
  }

  return deliveries;
}

/** Crosses a portal through its anchor and follows regular ancestors between popup surfaces. */
function getLogicalParent(element: Element): Element | undefined {
  const owner = popupConnections.get(element);
  if (owner) {
    return owner.anchor;
  }

  const parent = element.assignedSlot ?? element.parentElement;
  if (parent) {
    return parent;
  }

  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : undefined;
}

/** Delivers captured listeners in bubble order at the native surface they share. */
export function notifyPopupClick(event: MouseEvent) {
  const surface = event.currentTarget;
  if (!(surface instanceof HTMLElement) || event.cancelBubble) {
    return;
  }

  const deliveries = pendingClicks.get(event);
  const listeners = deliveries?.get(surface);
  if (!deliveries || !listeners) {
    return;
  }

  deliveries.delete(surface);
  if (!deliveries.size) pendingClicks.delete(event);

  for (const notify of listeners) {
    notify.call(surface, event);
    if (event.cancelBubble) break;
  }
}
