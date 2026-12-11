import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { tabFocusCases, type TreeSelectTabProfile } from '../tree-select/tree-select-tab-focus-driver';
import Fixture from './TreeSelectTabFocusFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(tabFocusCases, profile) || !target) {
  throw new Error('Missing TreeSelect Tab profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as TreeSelectTabProfile } });
