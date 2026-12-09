import type { FocusEventHandler, MouseEventHandler, TouchEventHandler } from 'svelte/elements';

/** Native callbacks on the authored popup trigger. */
export interface PopupTriggerEvents<T extends Element = Element> {
  onMouseEnter?: MouseEventHandler<T>;
  onMouseLeave?: MouseEventHandler<T>;
  onMouseDown?: MouseEventHandler<T>;
  onClick?: MouseEventHandler<T>;
  onContextMenu?: MouseEventHandler<T>;
  onTouchStart?: TouchEventHandler<T>;
  onFocus?: FocusEventHandler<T>;
  onBlur?: FocusEventHandler<T>;
}
