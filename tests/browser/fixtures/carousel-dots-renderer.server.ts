import { render } from 'svelte/server';
import Fixture from './CarouselDotsRendererFixture.svelte';

/** Renders the dot list and grouped slides before strict hydration. */
export function renderCarouselDotsRenderer() {
  const { head, body } = render(Fixture);
  return { head, body };
}
