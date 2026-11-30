import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import reference from '../../reference/ant-design-collapse-height-reference.json';
import CollapseHeightFixture from './CollapseHeightFixture.svelte';

const root = document.getElementById('root');
const query = new URLSearchParams(location.search);
const sample = reference.samples.find(sample => sample.profile.name === query.get('profile'));
if (!root || !sample) {
  throw new Error('Missing the Collapse height fixture or profile');
}

const props = { profile: sample.profile };
if (query.has('hydrate')) {
  root.addEventListener('hydrate-collapse-height', () => {
    hydrate(CollapseHeightFixture, { target: root, props, recover: false });
    root.dataset.hydrated = 'true';
  }, { once: true });
  root.dataset.hydrationReady = 'true';
}
else {
  mount(CollapseHeightFixture, { target: root, props });
}
