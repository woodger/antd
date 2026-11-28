import { render } from 'svelte/server';
import GridBreakpointHookFixture from './GridBreakpointHookFixture.svelte';

/** Renders the same fixture before the browser attaches its media queries. */
export function renderGridBreakpointHook() {
  return render(GridBreakpointHookFixture);
}
