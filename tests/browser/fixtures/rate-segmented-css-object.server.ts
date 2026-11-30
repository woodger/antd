import { render } from 'svelte/server';
import RateSegmentedCssObjects from './RateSegmentedCssObjects.svelte';

/** Produces the initial styled controls for the hydration comparison. */
export function renderRateSegmentedCssObjects() {
  return render(RateSegmentedCssObjects);
}
