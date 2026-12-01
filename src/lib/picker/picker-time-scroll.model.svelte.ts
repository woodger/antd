// Keeps built-in clock positions across a popup close without retaining its DOM or listeners.
import { untrack } from 'svelte';
import type { DatePickerMode } from './date-picker.types';

export type PickerTimeScrollMemory = Map<string, { signature: string; top: number; }>;

interface TimeScrollScope {
  open: boolean;
  target?: HTMLElement | ShadowRoot;
  mode: DatePickerMode;
  clock: boolean;
  showTime: boolean;
  replacement: boolean;
}

/** Retains positions for the same built-in panel and clears them when its owner changes. */
export function createPickerTimeScrollMemory(read: () => TimeScrollScope, captureCalendar: () => void) {
  const memory: PickerTimeScrollMemory = new Map();
  let target: TimeScrollScope['target'];
  let panel: 'clock' | 'datetime' | undefined;
  let wasOpen = false;

  $effect.pre(() => {
    const scope = read();
    const moved = target !== scope.target;
    target = scope.target;
    if (moved) memory.clear();

    if (scope.open) {
      const hasColumns = scope.mode === 'time' || scope.mode === 'date'
        && (scope.clock || scope.showTime);
      const next = !hasColumns || scope.replacement ? undefined
        : scope.clock ? 'clock' : 'datetime';
      if (panel !== next) memory.clear();
      panel = next;
    }
    else if (wasOpen && !moved && panel === 'datetime') {
      // DateTimePanel reads its last laid-out columns before Svelte hides the popup.
      untrack(captureCalendar);
    }
    wasOpen = scope.open;
  });

  return memory;
}
