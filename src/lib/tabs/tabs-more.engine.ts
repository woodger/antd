// Tabs resolves overflow popup placement overrides before handing them to the popup runtime.

import { getDropdownActions } from '../dropdown/dropdown.engine';
import type { TabsMorePlacements, TabsMoreProps } from './tabs.types';

// Table placements rc-dropdown 1.0.3; MIT, vendor/LICENSE.rc-dropdown.
const targetOffset = [0, 0] as const;
const overflow = { adjustX: 1, adjustY: 1 };
const placements: TabsMorePlacements = {
  topLeft: {
    points: ['bl', 'tl'],
    offset: [0, -4],
    targetOffset,
    overflow
  },
  top: {
    points: ['bc', 'tc'],
    offset: [0, -4],
    targetOffset,
    overflow
  },
  topRight: {
    points: ['br', 'tr'],
    offset: [0, -4],
    targetOffset,
    overflow
  },
  bottomLeft: {
    points: ['tl', 'bl'],
    offset: [0, 4],
    targetOffset,
    overflow
  },
  bottom: {
    points: ['tc', 'bc'],
    offset: [0, 4],
    targetOffset,
    overflow
  },
  bottomRight: {
    points: ['tr', 'br'],
    offset: [0, 4],
    targetOffset,
    overflow
  }
};

// Respect an explicit builtinPlacements override, including a cleared map.
export function getTabsMorePlacements(more: TabsMoreProps | undefined) {
  return more && Object.hasOwn(more, 'builtinPlacements')
    ? more.builtinPlacements ?? {} : more?.placements ?? placements;
}

/** Dropdown/useAction: Independent actions, contextMenu hide fallback and touch for hover. */
export function getTabsMoreActions(more: Pick<TabsMoreProps, 'trigger' | 'showAction' | 'hideAction'>) {
  return getDropdownActions(more.trigger ?? 'hover', more.showAction, more.hideAction);
}
