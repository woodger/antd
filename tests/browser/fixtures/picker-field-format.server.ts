import { render } from 'svelte/server';
import Fixture, { type PickerFieldFormatProfile } from './PickerFieldFormatFixture.svelte';

/** Renders the same formatted fields that the browser hydrates. */
export function renderPickerFieldFormat(profile: PickerFieldFormatProfile) {
  return render(Fixture, { props: { profile } });
}
