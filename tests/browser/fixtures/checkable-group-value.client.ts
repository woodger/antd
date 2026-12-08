import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { checkableGroupValueProfiles } from '../checkable-group-value-driver';
import CheckableGroupValueFixture from './CheckableGroupValueFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = checkableGroupValueProfiles.find(entry => entry.id === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the checkable group profile or mount target');
}

mount(CheckableGroupValueFixture, { target, props: { profile, refuse: query.has('refuse') } });
