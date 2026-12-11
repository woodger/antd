// Snapshots delegated trigger listeners before the DOM event runs through the authored child.
// Popup wrappers keep their native request handlers and share delivery when they wrap one trigger.
import { on } from 'svelte/events';
import { withEventCurrentTarget } from '../event-target.dom';
import { isPopupEventBoundary } from './popup-ownership.dom';
import type { PopupTriggerEvents } from './popup-trigger.types';

const eventProps = {
  mouseover: 'onMouseEnter',
  mouseout: 'onMouseLeave',
  mousedown: 'onMouseDown',
  click: 'onClick',
  contextmenu: 'onContextMenu',
  touchstart: 'onTouchStart',
  focusin: 'onFocus',
  focusout: 'onBlur'
} as const satisfies Record<string, keyof PopupTriggerEvents>;

type TriggerEventType = keyof typeof eventProps;
type Delivery = () => void;
export interface PopupTriggerListeners {
  receiver: PopupTriggerEvents;
  callbacks: PopupTriggerEvents;
}

type TriggerScope = {
  wrapped: boolean;
  read: () => PopupTriggerListeners | undefined;
};

const eventTypes = Object.keys(eventProps) as TriggerEventType[];
const owners = new WeakMap<Element, TriggerScope>();
const pending = new WeakMap<Event, Map<Element, Delivery[]>>();

/** Finds the first authored node on this path through any directly nested trigger wrappers. */
function getTriggerTarget(path: EventTarget[], index: number, boundary: Element) {
  let target = boundary;
  let scope = owners.get(target);
  while (scope?.wrapped) {
    const child = path[--index];
    if (!(child instanceof Element)) {
      return target.firstElementChild ? undefined : target;
    }
    target = child;
    scope = owners.get(target);
  }
  return target;
}

/** Retains each callback and its authored trigger for the current native dispatch. */
function snapshot(kind: TriggerEventType, event: Event, target: Element, owner: TriggerScope) {
  if ((kind === 'mouseover' || kind === 'mouseout') && event instanceof MouseEvent
    && event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) {
    return undefined;
  }

  const rendered = owner.read();
  if (!rendered) return undefined;
  const notify = rendered.callbacks[eventProps[kind]];
  if (!notify) return undefined;

  // The DOM event name selects the callback's native event type.
  const deliver = notify as (event: Event & { currentTarget: Element }) => void;
  return () => withEventCurrentTarget(event, target, native => deliver.call(rendered.receiver, native));
}

/** Associates adjacent wrappers with a shared target and stops the route at a popup surface. */
function getDeliveries(event: Event, kind: TriggerEventType) {
  const path = event.composedPath();
  const deliveries = new Map<Element, Delivery[]>();
  let group: { target: Element; boundary: Element; callbacks: Delivery[]; } | undefined;

  for (const [index, element] of path.entries()) {
    if (!(element instanceof Element)) continue;
    if (isPopupEventBoundary(element)) break;
    const owner = owners.get(element);
    if (!owner) continue;

    const target = getTriggerTarget(path, index, element);
    if (!target) continue;
    if (group?.target !== target) {
      group = { target, boundary: element, callbacks: [] };
    }
    else {
      deliveries.delete(group.boundary);
      group.boundary = element;
    }

    const notify = snapshot(kind, event, target, owner);
    if (notify) group.callbacks.push(notify);
    if (group.callbacks.length) deliveries.set(element, group.callbacks);
  }
  return deliveries;
}

/** Captures receivers before content handlers and releases snapshots that never reach bubble. */
function capture(event: Event) {
  if (pending.has(event) || !Object.hasOwn(eventProps, event.type)) return;

  const deliveries = getDeliveries(event, event.type as TriggerEventType);
  if (deliveries.size === 0) return;

  pending.set(event, deliveries);
  setTimeout(() => {
    if (pending.get(event) === deliveries) pending.delete(event);
  }, 0);
}

/** A nested popup or mask can remain inside an ancestor trigger's native wrapper. */
function isTriggerEvent(event: Event, boundary = event.currentTarget) {
  for (const element of event.composedPath()) {
    if (element === boundary) break;
    if (element instanceof Element && isPopupEventBoundary(element)) return false;
  }
  return true;
}

/** Runs the existing trigger action before delivering the snapshotted listeners at its boundary. */
function forward<T extends Event>(action?: (event: T) => void, owner?: Element) {
  return (event: T) => {
    const boundary = owner ?? event.currentTarget;
    const deliveries = pending.get(event);
    let callbacks: Delivery[] | undefined;
    if (deliveries && boundary instanceof Element) {
      callbacks = deliveries.get(boundary);
      deliveries.delete(boundary);
      if (deliveries.size === 0) pending.delete(event);
    }

    if (action && isTriggerEvent(event, boundary)) action(event);
    for (const notify of callbacks ?? []) notify();
  };
}

/** Retains the current callbacks while a DOM event tears down its owning Svelte scope. */
export function usePopupTriggerListeners(getOptions: () => PopupTriggerEvents | undefined) {
  let rendered: PopupTriggerListeners | undefined;

  $effect.pre(() => {
    // Removing a focused trigger can dispatch focusout while its Svelte scope is being destroyed.
    const receiver = getOptions();
    rendered = receiver && {
      receiver,
      callbacks: {
        onMouseEnter: receiver.onMouseEnter,
        onMouseLeave: receiver.onMouseLeave,
        onMouseDown: receiver.onMouseDown,
        onClick: receiver.onClick,
        onContextMenu: receiver.onContextMenu,
        onTouchStart: receiver.onTouchStart,
        onFocus: receiver.onFocus,
        onBlur: receiver.onBlur
      }
    };
  });

  return () => rendered;
}

/** Registers the scope independently of callback replacement or template re-rendering. */
export function usePopupTriggerEvents(
  getBoundary: () => Element | undefined,
  getOptions: () => PopupTriggerEvents,
  wrapped = true,
  capturesContextMenu = false
) {
  const read = usePopupTriggerListeners(getOptions);
  const observes = $derived.by(() => {
    const options = getOptions();
    return eventTypes.some(kind => Boolean(options[eventProps[kind]]));
  });

  $effect(() => {
    const boundary = getBoundary();
    if (!boundary) return;
    const owner: TriggerScope = { wrapped, read };
    owners.set(boundary, owner);
    return () => {
      if (owners.get(boundary) === owner) owners.delete(boundary);
    };
  });

  $effect(() => {
    const boundary = getBoundary();
    if (!boundary || !observes) return;
    const listeners = eventTypes.filter(kind => !capturesContextMenu || kind !== 'contextmenu');
    const disconnect = listeners.map(kind => on(boundary, kind, capture, {
      capture: true,
      passive: kind === 'touchstart'
    }));
    return () => disconnect.forEach(release => release());
  });

  return { capture, isTriggerEvent, forward, deliver: forward() };
}
