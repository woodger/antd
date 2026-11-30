import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import reference from '../../reference/ant-design-picker-focus-reference.json';
import PickerFocusFixture from './PickerFocusFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profileId = query.get('profile');
const sample = [...reference.samples, ...reference.observations]
  .find(sample => sample.profile.id === profileId);
if (!target || !sample) {
  throw new Error('Missing the picker focus root or profile');
}

mount(PickerFocusFixture, {
  target, props: { profile: sample.profile, nativeHooks: query.has('native') }
});
