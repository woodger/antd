import { render } from 'svelte/server';
import EmptyContentCase from './EmptyContentCase.svelte';

/** Renders the public package fixture before the browser edits or hydrates it. */
export function renderEmptyContent() {
  return render(EmptyContentCase);
}
