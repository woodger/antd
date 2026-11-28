import { hydrate, mount } from 'svelte';
import GridBreakpointHookFixture from './GridBreakpointHookFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Grid breakpoint hook fixture needs a mount target');
}

const query = new URLSearchParams(location.search);
const props = { shifted: query.has('shifted') };

if (target.hasChildNodes()) {
  hydrate(GridBreakpointHookFixture, { target, props, recover: false });
}
else {
  mount(GridBreakpointHookFixture, { target, props });
}
