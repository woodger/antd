// Mounts the package's Dropdown with geometry and disposal probes.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { dropdownAnchorProfiles } from '../dropdown/dropdown-anchor-options-driver';
import Fixture from './DropdownAnchorOptionsFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = dropdownAnchorProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing Dropdown anchor profile or mount target');
}

mount(Fixture, { target, props: { profile, unmountDuringAlignment: params.has('unmount') } });
