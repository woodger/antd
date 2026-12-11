// Mounts the built package with one independently captured trigger-action scenario.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { dropdownActionNames } from '../dropdown/dropdown-trigger-actions-driver';
import Fixture from './DropdownTriggerActionsFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = dropdownActionNames.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing Dropdown trigger profile or mount target');
}

mount(Fixture, { target, props: { profile } });
