// Steps resolves unique item keys and progress state independently of the interactive buttons.

import type { StepsItem, StepsStatus } from './steps.types';

// Keep the first occurrence of each step key in the supplied order.
export function normalizeStepsItems(items: readonly StepsItem[]): StepsItem[] {
  const seen = new Set<string>();
  return items.filter(item => {
    if (seen.has(item.key)) {
      return false;
    }

    seen.add(item.key);
    return true;
  });
}

// Clamp the current step to the list, allowing the completed position.
export function normalizeStepsCurrent(current: number, count: number): number {
  return Math.min(count, Math.max(0, Number.isFinite(current) ? Math.trunc(current) : 0));
}

// Use an item's status before computing it relative to the current step.
export function getStepsStatus<T extends { key: string; status?: StepsStatus; }>(
  item: T,
  index: number,
  current: number,
  status: StepsStatus
): StepsStatus {
  return item.status ?? (index < current ? 'finish' : index === current ? status : 'wait');
}
