// Drives both mount and strict hydration of the public Badge.Ribbon fixture.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './BadgeRibbonContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Badge.Ribbon content root');
}

const params = new URLSearchParams(location.search);
const props = { id: params.get('profile') ?? 'end-ltr' };
if (params.has('hydrate')) {
  target.addEventListener('hydrate-ribbon', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
