// Mounts the current Compact adapters through their public package exports.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SpaceCompactAdaptersFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Compact adapters root');
}

mount(Fixture, { target });
