import { render } from 'svelte/server';
import Fixture from './RateTooltipAnchorFixture.svelte';

/** Produces the original Rate list and hidden tooltip content before browser hydration. */
export function renderRateTooltipAnchor() {
  return render(Fixture, { props: { profile: 'hover', nativeDefaults: true } });
}
