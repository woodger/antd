import { render } from 'svelte/server';
import PickerAuthoredFocusFixture, {
  type PickerAuthoredFocusProfile
} from './PickerAuthoredFocusFixture.svelte';

/** Renders the same built-package owner used by the browser and hydration tests. */
export function renderPickerAuthoredFocus(profile: PickerAuthoredFocusProfile) {
  return render(PickerAuthoredFocusFixture, { props: { profile } });
}
