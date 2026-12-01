import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import reference from '../../reference/ant-design-picker-editor-options-reference.json';
import Fixture from './PickerEditorOptionsFixture.svelte';

const query = new URLSearchParams(location.search);
const target = document.getElementById('root');
const sample = reference.samples.find(item => item.profile.id === query.get('profile'));
if (!target || !sample) {
  throw new Error('Missing picker editor options host or profile');
}
const props = { profile: sample.profile, native: query.has('native'), generated: query.has('generated') };

if (query.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
