import { render } from 'svelte/server';
import Fixture from './ConfigTooltipUniqueFixture.svelte';

/** Renders the owner and triggers of a controlled shared tooltip before hydration. */
export function renderConfigTooltipUnique() {
  return render(Fixture, { props: { mode: 'toggle', initialUnique: true } });
}
