import { render } from 'svelte/server';
import Fixture from './BreadcrumbRendererFixture.svelte';

/** Renders the value-producing trail before its Dropdown attaches to the browser. */
export function renderBreadcrumbRenderer() {
  const { head, body } = render(Fixture);
  return { head, body };
}
