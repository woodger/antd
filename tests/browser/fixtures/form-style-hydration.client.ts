import { hydrate } from 'svelte';
import Fixture from './FormStyleFixtures.svelte';

const target = document.getElementById('root');
if (!(target instanceof HTMLElement)) {
  throw new Error('The Form style hydration target is missing');
}

hydrate(Fixture, { target, props: { profile: 'native' } });
target.dataset.hydrated = 'true';
