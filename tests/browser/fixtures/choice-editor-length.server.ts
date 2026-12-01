import { render } from 'svelte/server';
import Fixture, { type ChoiceEditorLengthProfile } from './ChoiceEditorLengthFixture.svelte';

/** Supplies DOM-free public package HTML with the configured editor constraint. */
export function renderEditorLengthFixture(profile: ChoiceEditorLengthProfile) {
  return render(Fixture, { props: { profile } });
}
