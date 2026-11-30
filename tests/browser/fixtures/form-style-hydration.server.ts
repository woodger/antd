import { render } from 'svelte/server';
import Fixture from './FormStyleFixtures.svelte';

/** Renders an authored Form through the built package in a DOM-free environment. */
export function renderFormStyle(profile = 'native') {
  return render(Fixture, { props: { profile } });
}
