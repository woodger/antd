import { render } from 'svelte/server';
import AutoCompleteNullableValueFixture from './AutoCompleteNullableValueFixture.svelte';
import type { NullableCompletionEditor } from '../auto-complete/auto-complete-null-value-driver';

/** Renders the package fixture and extracts the HTML for transport to the browser. */
export function renderNullableCompletion(editor: NullableCompletionEditor) {
  const { head, body } = render(AutoCompleteNullableValueFixture, { props: { editor } });
  return { head, body };
}
