import { hydrate, mount } from 'svelte';
import Fixture from './ConfigProviderCspFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing ConfigProvider CSP fixture root');
}
const params = new URLSearchParams(location.search);
const mode = params.get('profile');
const profile = mode === 'tour' || mode === 'tour-reset' ? 'tour'
  : mode === 'strict' || mode === 'shadow' ? mode : 'nested';
const container = params.get('container');
const portal = container === 'inline' || container === 'custom' || container === 'body'
  ? container : 'default';
const props = { profile, portal } as const;
if (params.has('ssr')) {
  target.addEventListener('hydrate-csp', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.ready = 'true';
}
else {
  mount(Fixture, { target, props });
}
