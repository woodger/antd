import { render } from 'svelte/server';
import Fixture, { type ChoiceEditorFocusProfile } from './ChoiceEditorFocusFixture.svelte';

/** Renders the public package without access to browser APIs. */
export function renderEditorFocusFixture(profile: ChoiceEditorFocusProfile) {
  return render(Fixture, { props: { profile } });
}
