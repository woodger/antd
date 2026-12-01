// Uses the same component fixture to test SSR and strict hydration.
import { render } from 'svelte/server';
import ModalCssObjectFixtures from './ModalCssObjectFixtures.svelte';
import ModalSemanticFixtures from './ModalSemanticFixtures.svelte';

/** Renders the initial HTML under the selected semantic profile. */
export function renderModalSemantics(id: string) {
  const fixture = id.startsWith('css-object-') ? ModalCssObjectFixtures : ModalSemanticFixtures;
  return render(fixture, { props: { id } });
}
