// FloatButton placement and progress depend on supplied values. The DOM runtime measures the scroll
// target.

import type { FloatButtonPlacement } from './float-button.types';
// Use the upward direction when no supported placement is supplied.
export function floatButtonPlacement(placement?: string): FloatButtonPlacement {
  return placement === 'bottom' || placement === 'left' || placement === 'right'
    ? placement
    : 'top';
}
// Measure scroll progress against the distance the container can actually scroll.
export function backTopProgress(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number
): number {
  const maximum = Math.max(scrollHeight - clientHeight, 0);
  return maximum > 0 ? Math.min(Math.max(scrollTop / maximum, 0), 1) : 0;
}
