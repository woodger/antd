import { render } from 'svelte/server';
import TableColumnsFixture from './TableColumnsFixture.svelte';
import TableColumnDeclarationFixtures from './TableColumnDeclarationFixtures.svelte';

/** Renders the initial header without media queries and keeps the editor in the first row. */
export function renderTableColumnsFixture() {
  return render(TableColumnsFixture, { props: { profileId: 'responsive', editor: true } });
}

/** Renders the declared headers and rows with a focusable editor. */
export function renderTableDeclarationFixture() {
  return render(TableColumnDeclarationFixtures, { props: { editor: true } });
}
