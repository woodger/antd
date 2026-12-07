import { render } from 'svelte/server';
import Fixture from './ImagePreviewContentFixtures.svelte';

/** Renders a nested cover so the browser hydrates its real server markup. */
export function renderImagePreviewContent() {
  return render(Fixture, { props: { initialCover: 'configured' } });
}
