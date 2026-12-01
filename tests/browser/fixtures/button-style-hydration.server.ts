import { render } from 'svelte/server';
import Fixture from './ButtonStyleFixtures.svelte';

/** Renders the public Button fixture for package SSR and browser hydration. */
export function renderButtonStyle() {
  return render(Fixture);
}
