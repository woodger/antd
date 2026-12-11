import { render } from 'svelte/server';
import Fixture from './CarouselArrowRendererFixture.svelte';

/** Provides the original arrow elements for strict hydration. */
export function renderCarouselArrowRenderer() {
  const { head, body } = render(Fixture);
  return { head, body };
}
