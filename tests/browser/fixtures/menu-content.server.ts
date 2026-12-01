import { render } from 'svelte/server';
import Fixture from './MenuContentFixtures.svelte';

/** Renders the same Menu nodes that the strict hydration case attaches to. */
export function renderMenuContent(direction: 'ltr' | 'rtl') {
  return render(Fixture, { props: { direction } });
}
