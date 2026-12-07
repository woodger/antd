import { render } from 'svelte/server';
import Fixture from './TourRenderersFixture.svelte';

/** Renders the owner before hydration opens any Tour portal. */
export function renderTourRenderers() {
  const { head, body } = render(Fixture);
  return { head, body };
}
