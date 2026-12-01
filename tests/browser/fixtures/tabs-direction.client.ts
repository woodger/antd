// Starts the fixture from either a new mount or a packaged server render.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture, { type TabsDirectionProfile } from './TabsDirectionFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Tabs direction fixture root');
}

const query = new URLSearchParams(location.search);
const id = query.get('profile');
const profile: TabsDirectionProfile = id === 'horizontal' || id === 'card'
  ? { id, start: 'rtl', provider: 'ltr' }
  : { id: 'vertical', start: 'omitted', provider: 'rtl' };

if (query.has('hydrate')) {
  target.addEventListener('hydrate-tabs-direction', () => {
    hydrate(Fixture, { target, props: { profile }, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
