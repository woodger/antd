import { render } from 'svelte/server';
import Fixture from './PaginationProducersFixture.svelte';

/** Supplies the original controls for strict hydration against the public package. */
export function renderPaginationProducers() {
  const { body, head } = render(Fixture);
  return { body, head };
}
