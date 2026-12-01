import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture, { type IdentityProfile } from './CascaderPathIdentityFixture.svelte';

/** Mounts one identity scenario in isolation. */
function mountFixture() {
  const target = document.getElementById('root');
  const query = new URLSearchParams(location.search);
  const profile = query.get('profile');
  const profiles: readonly IdentityProfile[] = ['mixed', 'empty', 'separator', 'loading'];
  const current = profiles.find(name => name === profile);
  if (!target || !current) {
    throw new Error('The Cascader identity fixture requires a root and a known profile');
  }

  if (query.has('hydrate')) {
    prepareHydration(target, current);
  }
  else {
    mount(Fixture, { target, props: { profile: current } });
  }
}

/** Waits for the test to insert the server HTML before claiming its nodes. */
function prepareHydration(target: HTMLElement, profile: IdentityProfile) {
  target.addEventListener('hydrate-identity', hydrateFixture, { once: true });
  target.dataset.hydration = 'ready';

  /** Uses the same initial selection as the server and disables hydration recovery. */
  function hydrateFixture() {
    hydrate(Fixture, { target, recover: false, props: { profile, selected: true } });
    target.dataset.hydration = 'complete';
  }
}

mountFixture();
