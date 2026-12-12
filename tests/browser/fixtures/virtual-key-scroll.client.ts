// Mounts the selected virtual scroll profile from the built Svelte package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { virtualKeyScrollProfiles } from '../virtual-key-scroll-driver';
import Fixture from './VirtualKeyScrollFixture.svelte';

const root = document.getElementById('root');
const query = new URLSearchParams(location.search);
const id = query.get('profile');
const profile = virtualKeyScrollProfiles.find(item => item.id === id);
if (!root || !profile) {
  throw new Error('Missing virtual scroll profile');
}

mount(Fixture, { target: root, props: { profile } });
