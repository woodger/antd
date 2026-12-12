// Sider observes the caller's window. The component owns the collapsed state.

import { siderMaxWidths } from './layout.engine';
import type { GridBreakpoint } from '../grid/grid.types';

// Publish breakpoint changes and release the media query listener on disconnect.
export function connectSiderBreakpoint(
  view: Pick<Window, 'matchMedia'>,
  breakpoint: GridBreakpoint,
  update: (broken: boolean) => void
) {
  const media = view.matchMedia(`screen and (max-width: ${siderMaxWidths[breakpoint]})`);
  let active = true;
  // Report media changes only while this Sider subscription remains active.
  function publish() {
    if (active)
      update(media.matches);
  }
  media.addEventListener('change', publish);
  publish();
  // Disable delivery and remove the media query listener.
  return () => {
    active = false;
    media.removeEventListener('change', publish);
  };
}
