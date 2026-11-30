import { render } from 'svelte/server';
import Fixture from './BadgeRibbonContentFixtures.svelte';

/** Serves the built package's caption and children before hydration attaches their events. */
export function renderRibbonContent(id: string) {
  return render(Fixture, { props: { id } });
}
