import { render } from 'svelte/server';
import Fixture from './RateTooltipAnchorFixture.svelte';

/** Produces the original Rate list and hidden tooltip content before browser hydration. */
export function renderRateTooltipAnchor(profile: 'hover' | 'styled' = 'hover') {
  const nativeDefaults = profile === 'hover';
  return render(Fixture, { props: { profile, nativeDefaults } });
}
