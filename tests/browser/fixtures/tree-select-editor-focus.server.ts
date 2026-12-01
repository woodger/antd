import { render } from 'svelte/server';
import Fixture, { type TreeSelectEditorFocusProfile } from './TreeSelectEditorFocusFixture.svelte';

/** Renders a TreeSelect editor and its initial focus attributes without browser APIs. */
export function renderTreeSelectEditorFocus(profile: TreeSelectEditorFocusProfile) {
  return render(Fixture, { props: { profile } });
}
