import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import DrawerCssObjectFixtures from './DrawerCssObjectFixtures.svelte';
import Fixture from './DrawerPanelFixtures.svelte';

const target = document.getElementById('root');
if (!target) throw new Error('Missing Drawer panel hydration target');

// Connects an existing server section and prohibits fallback to the new DOM.
target.addEventListener('hydrate-drawer-panel', () => {
  const params = new URLSearchParams(location.search);
  if (params.has('drawer-css-object')) {
    hydrate(DrawerCssObjectFixtures, { target, recover: false });
  }
  else {
    hydrate(Fixture, { target, props: { initialProfile: 'forced' }, recover: false });
  }
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
