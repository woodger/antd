import { render } from 'svelte/server';
import InputCountContentFixture from './InputCountContentFixture.svelte';

/** Renders the published Input members with the same count setup as the browser. */
export function renderCountContent() {
  return render(InputCountContentFixture);
}
