import { render } from 'svelte/server';
import SpinContentFixture from './SpinContentFixture.svelte';

/** Renders the public Spin fixture before the browser edits and hydrates the draft. */
export function renderSpinContent() {
  return render(SpinContentFixture);
}
