// Observes outside presses and reconstructs compatibility mouse events consumed by native controls.

export type OutsideEventMode = 'pointer' | 'mouse' | 'mousedown';

type OutsidePressOptions = {
  outsideEvents?: OutsideEventMode;
  outsidePointerPress?: (event: PointerEvent) => boolean;
};

/** Finds the nearest native surface that can suppress compatibility mouse events. */
function getNativePressSurface(target: EventTarget | null | undefined) {
  return target instanceof Element ? target.closest('[popover], [data-ant-slider-range]') : null;
}

/** A range consumes the mouse press before it reaches the window's bubble listeners. */
function canReplayNativePress(mode: OutsideEventMode, target: EventTarget | null) {
  return mode === 'mouse' || (mode === 'mousedown'
    && getNativePressSurface(target)?.hasAttribute('data-ant-tooltip') === true);
}

/** Restores outside requests when native range or tooltip handling consumes mousedown. */
export function isNativeOutsidePress(event: PointerEvent): boolean {
  if (!event.isTrusted) {
    return false;
  }

  const target = event.composedPath()[0];
  const surface = getNativePressSurface(target);
  const range = surface?.hasAttribute('data-ant-slider-range');
  if (!range && !surface?.hasAttribute('data-ant-tooltip')) {
    return false;
  }

  // A completed touch can emit click after native handling suppresses mousedown.
  if (event.pointerType === 'touch') {
    return event.type === 'click';
  }
  if (range && target instanceof HTMLInputElement && target.disabled) {
    return false;
  }

  return event.type === 'pointerdown' && event.isPrimary;
}

/** Uses the same press sequence for individual popups and groups such as Menu branches. */
export function watchPopupOutsidePress(
  view: Window,
  options: OutsidePressOptions,
  isVisible: () => boolean,
  onPress: (target: EventTarget | null, event: Event) => void,
  { afterOwner = false }: { afterOwner?: boolean } = {}
) {
  const document = view.document;
  // A group's capture listeners run downstream from the surrounding popup's capture.
  const mouseCapture = afterOwner ? document : view;
  const pointerCapture = afterOwner ? document.documentElement : document;
  let rangeTouch: { press: PointerEvent; origin: Element; surface: Element } | undefined;

  const listeners = [
    listen(pointerCapture, 'pointerdown', handlePointerdown),
    listen(mouseCapture, 'mousedown', handleMousedown),
    listen(mouseCapture, 'contextmenu', handleMousedown)
  ];
  if ('outsideEvents' in options) {
    listeners.push(listen(view, 'mousedown', handleBubblingMousedown, false));
  }
  if ('outsidePointerPress' in options) {
    listeners.push(listen(mouseCapture, 'click', handleClick));
    listeners.push(listen(pointerCapture, 'pointercancel', clearRangeTouch));
  }

  /** The default outside press uses pointerdown, including touch and pen. */
  function handlePointerdown(event: PointerEvent) {
    const target = event.composedPath()[0] ?? event.target;
    const mode = options.outsideEvents ?? 'pointer';
    const replay = options.outsidePointerPress;
    if (isVisible() && mode === 'mouse' && replay) {
      rememberRangeTouch(event, target);
    }
    if (mode === 'pointer'
      || (replay && canReplayNativePress(mode, target) && replay.call(options, event))) {
      onPress(target, event);
    }
  }

  /** Retains the first hit because a range contact can move a thumb under the pointer. */
  function rememberRangeTouch(event: PointerEvent, target: EventTarget | null) {
    if (!event.isTrusted || !event.isPrimary) return;

    rangeTouch = undefined;
    if (event.pointerType !== 'touch' || !(target instanceof Element)) return;

    const surface = getNativePressSurface(target);
    if (surface?.hasAttribute('data-ant-slider-range')) {
      rangeTouch = { press: event, origin: target, surface };
    }
  }

  /** Releases the contact on completion or cancellation. */
  function clearRangeTouch(event: PointerEvent) {
    if (rangeTouch?.press.pointerId === event.pointerId) rangeTouch = undefined;
  }

  /** Capture mode includes both mousedown and contextmenu. */
  function handleMousedown(event: MouseEvent) {
    if (options.outsideEvents === 'mouse') {
      onPress(event.composedPath()[0] ?? event.target, event);
    }
  }

  /** Bubble mode honors mousedown propagation. */
  function handleBubblingMousedown(event: MouseEvent) {
    if (options.outsideEvents === 'mousedown') {
      onPress(event.composedPath()[0] ?? event.target, event);
    }
  }

  /** A focus-preserving popup can suppress mousedown and still receive a completed touch click. */
  function handleClick(event: PointerEvent) {
    const touch = rangeTouch;
    clearRangeTouch(event);
    if (!isVisible()) return;

    const target = event.composedPath()[0] ?? event.target;
    const mode = options.outsideEvents ?? 'pointer';
    if (!canReplayNativePress(mode, target) || !options.outsidePointerPress?.(event)) {
      return;
    }

    const surface = getNativePressSurface(target);
    if (!surface?.hasAttribute('data-ant-slider-range')) {
      onPress(target, event);
    }
    else if (touch?.press.pointerId === event.pointerId && touch.press.defaultPrevented
      && touch.surface === surface && surface.contains(touch.origin)) {
      onPress(touch.origin, event);
    }
  }

  /** Drops the contact when a connected popup hides. */
  function clearTouch() {
    rangeTouch = undefined;
  }

  /** Releases the contact and native listeners together. */
  function disconnect() {
    clearTouch();
    for (const remove of listeners) remove();
  }

  return { clearTouch, disconnect };
}

/** Registers immediately in the native event phase shared by Window, Document, and Element. */
function listen<Type extends keyof GlobalEventHandlersEventMap>(
  target: EventTarget,
  type: Type,
  handler: (event: GlobalEventHandlersEventMap[Type]) => void,
  capture = true
) {
  // The event map supplies the type that the generic EventTarget signature omits.
  const listener = handler as EventListener;
  target.addEventListener(type, listener, capture);
  return () => { target.removeEventListener(type, listener, capture); };
}
