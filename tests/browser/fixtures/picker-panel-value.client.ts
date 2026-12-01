import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PickerPanelValueFixture from './PickerPanelValueFixture.svelte';
import type { PickerPanelValueProfile } from './PickerPanelValueFixture.svelte';

const target = document.getElementById('root');
const profile = new URLSearchParams(location.search).get('profile');
if (!target || !profile) {
  throw new Error('Picker panel fixture requires a root and a profile');
}

mount(PickerPanelValueFixture, {
  target, props: { profile: JSON.parse(profile) as PickerPanelValueProfile }
});
