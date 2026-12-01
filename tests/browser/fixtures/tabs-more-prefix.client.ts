// Starts the package fixture with its standalone Tabs or Card owner.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './TabsMorePrefixFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Tabs More prefix fixture root');
}
const query = new URLSearchParams(location.search);
const requested = query.get('profile');
const profile = requested === 'motion' || requested === 'card' ? requested : 'tabs';

if (query.has('hydrate')) {
  target.addEventListener('hydrate-tabs-more-prefix', () => {
    hydrate(Fixture, { target, props: { profile, initiallyOpen: true }, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
