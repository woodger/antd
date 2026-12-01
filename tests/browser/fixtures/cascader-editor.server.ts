// Exposes the same editor props to the package SSR and browser hydration test.
import { render } from 'svelte/server';
import CascaderEditorFixtures from './CascaderEditorFixtures.svelte';

/** Renders an open, controlled search with a textarea and authored width. */
export function renderCascaderEditor() {
  return render(CascaderEditorFixtures, { props: { profile: 'controlled', initiallyOpen: true } });
}
