import { render } from 'svelte/server';
import Fixture from './UploadRendererProducersFixture.svelte';

/** Renders the combined list producers before strict hydration. */
export function renderUploadRendererProducers() {
  const { head, body } = render(Fixture);
  return { head, body };
}
