import { render } from 'svelte/server';
import Fixture, {
  type CascaderFocusSequence, type DependentSelectFocusProfile
} from './DependentSelectEditorFocusFixture.svelte';

/** Renders the selected editor before the browser adopts its server markup. */
export function renderDependentFocus(profile: DependentSelectFocusProfile, sequence?: CascaderFocusSequence) {
  return render(Fixture, { props: { profile, sequence } });
}
