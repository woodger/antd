// Mounts a Dropdown from the built package with the requested lifecycle profile.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { dropdownCompletionProfiles } from '../dropdown/dropdown-open-completion-driver';
import Fixture from './DropdownOpenCompletionFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = dropdownCompletionProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing Dropdown lifecycle profile or mount target');
}

mount(Fixture, { target, props: { profile } });
