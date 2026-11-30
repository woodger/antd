// Drives mount and strict hydration for authored Avatar.Group children.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './AvatarGroupChildrenFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing authored Avatar.Group root');
}

const params = new URLSearchParams(location.search);
const props = { id: params.get('profile') ?? 'group-ltr' };
if (params.has('hydrate')) {
  target.addEventListener('hydrate-avatar-group', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
