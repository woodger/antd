import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import reference from '../../reference/ant-design-picker-field-format-reference.json';
import Fixture from './PickerFieldFormatFixture.svelte';

const params = new URLSearchParams(location.search);
const sample = reference.samples.find(item => item.profile.id === params.get('profile'));
const target = document.getElementById('root');
if (!target || !sample) {
  throw new Error('Missing picker format fixture host or profile');
}

const props = { profile: sample.profile };
if (params.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
