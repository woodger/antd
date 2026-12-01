import { render } from 'svelte/server';
import Fixture from './SplitterMasonryCssObjects.svelte';

/** Renders a layout profile without measuring its container or item dimensions. */
export function renderCssObjects(kind: 'splitter' | 'masonry') {
  return render(Fixture, { props: { kind } });
}
