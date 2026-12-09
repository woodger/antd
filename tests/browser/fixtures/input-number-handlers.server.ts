import { render } from 'svelte/server';
import Fixture from './InputNumberHandlersFixture.svelte';

/** Renders own empty handlers on both sides before hydration. */
export function renderInputNumberHandlers() {
  const { head, body } = render(Fixture, { props: { mode: 'spinner', initialStage: 2 } });
  return { head, body };
}
