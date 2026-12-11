// Mounts the Rate anchor fixture or hydrates the server-rendered list on request.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { rateTooltipProfiles } from '../rate/rate-tooltip-anchor-driver';
import Fixture from './RateTooltipAnchorFixture.svelte';

const target = document.getElementById('root');
const params = new URLSearchParams(location.search);
const profile = rateTooltipProfiles.find(name => name === params.get('profile'));
if (!target || !profile) {
  throw new Error('Missing Rate tooltip root or profile');
}

const props = { profile, nativeDefaults: params.has('native'), styled: params.has('styled') };
if (params.has('hydrate')) {
  target.addEventListener('hydrate-rate-tooltips', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
