import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import MenuIconRenderFixture from './MenuIconRenderFixture.svelte';
import { menuIconPhases, menuIconProfiles } from '../menu/menu-icon-render-driver';

const options = new URLSearchParams(location.search);
const profile = menuIconProfiles.find(entry => entry.id === options.get('case'));
const initialPhase = menuIconPhases.find(phase => phase === options.get('phase'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the menu icon profile or mount target');
}

document.documentElement.dir = profile.direction;
const props = { profile, initialPhase };

if (options.has('hydrate')) {
  hydrate(MenuIconRenderFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(MenuIconRenderFixture, { target, props });
}
