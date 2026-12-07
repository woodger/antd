import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import reference from '../../reference/ant-design-select-placeholder.json';
import Fixture from './SelectPlaceholderFixture.svelte';

const params = new URLSearchParams(location.search);
const sample = reference.cases.find(item => item.profile.id === params.get('profile'));
const target = document.getElementById('root');
if (!target || !sample) {
  throw new Error('Missing Select placeholder fixture or profile');
}

const props = { profile: sample.profile };
if (params.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
