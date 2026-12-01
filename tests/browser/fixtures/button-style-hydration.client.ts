import { hydrate } from 'svelte';
import Fixture from './ButtonStyleFixtures.svelte';

const root = document.getElementById('root');
if (!(root instanceof HTMLElement)) {
  throw new Error('Missing Button style hydration target');
}

hydrate(Fixture, { target: root });
root.dataset.hydrated = 'true';
