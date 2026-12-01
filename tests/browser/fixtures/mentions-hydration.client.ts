// Activates the public component after actions with the SSR node.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './MentionsHydrationFixture.svelte';

const host = document.getElementById('root');
if (!host) {
  throw new Error('Missing Mentions hydration host');
}

const profile = new URLSearchParams(location.search).get('mentions-hydration') ?? 'default-backward';
host.addEventListener('activate-mentions-hydration', event => {
  const target = (event as CustomEvent<HTMLElement>).detail;
  if (!target) {
    throw new Error('Missing Mentions hydration target');
  }

  const props = { profile };
  if (profile.endsWith('csr')) {
    mount(Fixture, { target, props });
  }
  else {
    hydrate(Fixture, { target, props, recover: false });
  }
  host.dataset.hydrated = 'true';
}, { once: true });
host.dataset.hydrationReady = 'true';
