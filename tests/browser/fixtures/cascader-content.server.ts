// Provides the real package markup for hydration with an initially open menu.
import { render } from 'svelte/server';
import CascaderContentFixtures from './CascaderContentFixtures.svelte';

/** Renders the same options and icons attached by the client. */
export function renderCascaderContent() {
  return render(CascaderContentFixtures, { props: { mode: 'single', initialOpen: true } });
}
