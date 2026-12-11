// Mounts the Listy request fixture against the locally built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { listyPendingProfiles } from '../listy/listy-pending-scroll-driver';
import Fixture from './ListyPendingScrollFixture.svelte';

const root = document.getElementById('root');
const query = new URLSearchParams(location.search);
const id = query.get('profile');
const profile = listyPendingProfiles.find(item => item.id === id);
if (!root || !profile) {
  throw new Error('Missing Listy scroll profile');
}

mount(Fixture, { target: root, props: { profile } });
