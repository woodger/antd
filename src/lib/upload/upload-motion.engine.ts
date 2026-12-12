import type { UploadFile } from './upload.types';

export interface UploadMotionItem<T = unknown> {
  key: string;
  file: UploadFile<T>;
  status: 'add' | 'keep' | 'remove';
}

/** Procedure diffKeys @rc-component/motion 1.3.3 (MIT, vendor/LICENSE.rc-motion) with uid retention. */
export function getUploadMotionItems<T>(
  previous: readonly UploadMotionItem<T>[],
  files: readonly UploadFile<T>[]
): UploadMotionItem<T>[] {
  const current = files.map(file => ({ key: file.uid, file }));
  let next: UploadMotionItem<T>[] = [];
  let currentIndex = 0;

  for (const old of previous) {
    let found = false;
    for (let index = currentIndex; index < current.length; index++) {
      const item = current[index];
      if (item.key !== old.key) continue;

      next.push(...current.slice(currentIndex, index).map(file => ({
        ...file, status: 'add' as const
      })));
      next.push({ ...item, status: 'keep' });
      currentIndex = index + 1;
      found = true;
      break;
    }
    if (!found) next.push({ ...old, status: 'remove' });
  }
  next.push(...current.slice(currentIndex).map(file => ({ ...file, status: 'add' as const })));

  // In the Source plain object erroneously counts inherited names uid; Map preserves keyed invariant.
  const counts = new Map<string, number>();
  for (const item of next) {
    const count = counts.get(item.key) ?? 0;
    counts.set(item.key, count + 1);
  }

  next = next.filter(item => {
    const count = counts.get(item.key) ?? 0;
    return count < 2 || item.status !== 'remove';
  });
  for (const item of next) {
    const count = counts.get(item.key) ?? 0;
    if (count > 1) item.status = 'keep';
  }

  return next;
}
