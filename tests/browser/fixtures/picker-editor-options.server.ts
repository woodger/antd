import { render } from 'svelte/server';
import Fixture, { type PickerEditorOptionsProfile } from './PickerEditorOptionsFixture.svelte';

/** Renders the same public-package picker owner that the browser hydrates. */
export function renderPickerEditorOptions(profile: PickerEditorOptionsProfile) {
  return render(Fixture, { props: { profile } });
}
