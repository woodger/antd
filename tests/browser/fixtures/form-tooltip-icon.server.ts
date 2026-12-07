import { render } from 'svelte/server';
import Fixture from './FormTooltipIconFixture.svelte';

/** Готовит SSR-разметку связанного поля и составной иконки. */
export function renderFormTooltipIcon() {
  return render(Fixture);
}
