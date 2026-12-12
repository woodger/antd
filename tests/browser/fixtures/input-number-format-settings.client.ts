// Mounts a formatting profile from the public package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { inputNumberFormatProfiles } from '../input-number/input-number-format-settings-driver';
import Fixture from './InputNumberFormatSettingsFixture.svelte';

const root = document.getElementById('root');
const query = new URLSearchParams(location.search);
const id = query.get('profile');
const profile = inputNumberFormatProfiles.find(item => item.id === id);
if (!root || !profile) {
  throw new Error('Missing InputNumber formatting profile');
}

mount(Fixture, { target: root, props: { profile } });
