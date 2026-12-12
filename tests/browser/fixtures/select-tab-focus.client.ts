import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { tabCases, type SelectTabProfile } from '../select/select-tab-focus-driver';
import Fixture from './SelectTabFocusFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(tabCases, profile) || !target) {
  throw new Error('Missing Select Tab profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as SelectTabProfile } });
