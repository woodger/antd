// Browser profiles can differ in interactions that never reach a unit test or server render.
import { isDeepStrictEqual } from 'node:util';

/** Treat only the top-level id as a label. All inputs and expected values must match. */
export function distinctCases<T extends { id: string }>(cases: readonly T[]): T[] {
  const seen: Omit<T, 'id'>[] = [];
  const distinct: T[] = [];

  for (const entry of cases) {
    const { id: _id, ...scenario } = entry;
    if (seen.some(previous => isDeepStrictEqual(previous, scenario))) {
      continue;
    }

    seen.push(scenario);
    distinct.push(entry);
  }

  return distinct;
}
