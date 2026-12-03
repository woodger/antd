import { render } from 'svelte/server';
import SplitterPanelFixtures from './SplitterPanelFixtures.svelte';

/** Supplies server markup with the local defaults and an editor in each panel. */
export function renderSplitterPanelFixture(composed = false) {
  return render(SplitterPanelFixtures, { props: { composed } });
}
