import { render } from 'svelte/server';
import Fixture from './StepsIconRendererFixture.svelte';

/** Produces the authored icon nodes before the client attaches to them. */
export function renderStepsIconRenderer() {
  const { head, body } = render(Fixture, { props: { initialMode: 'Build icon' } });
  return { head, body };
}
