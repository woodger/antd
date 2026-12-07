import { render } from 'svelte/server';
import Fixture from './CarouselNativeItemsFixture.svelte';

/** Renders the authored items through the public package before strict hydration. */
export function renderCarouselNativeItems() {
  const { head, body } = render(Fixture);
  return { head, body };
}
