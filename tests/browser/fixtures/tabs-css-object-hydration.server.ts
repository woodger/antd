import { render } from 'svelte/server';
import TabsCssObjectFixtures from './TabsCssObjectFixtures.svelte';

/** Starts hydration with CSS clears applied on the server. */
export function renderTabsCssObjects() {
  return render(TabsCssObjectFixtures, { props: { initialPhase: 1 } });
}
