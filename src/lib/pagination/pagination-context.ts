// A Transfer section owns its pager's container. Its list must stay adjacent to the rows.
import { getContext, setContext } from 'svelte';

const embeddedKey = Symbol('ant-pagination-embedded');

/** Requests a bare list for the next Pagination inside the adapter. */
export function provideEmbeddedPagination() {
  setContext(embeddedKey, true);
}

/** Keeps pagers inside custom descendants independent of the enclosing list. */
export function useEmbeddedPagination() {
  const embedded = getContext<boolean | undefined>(embeddedKey);
  if (embedded) {
    setContext(embeddedKey, false);
  }

  return embedded;
}
