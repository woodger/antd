import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  searchReleaseCases, type SearchReleaseProfile
} from '../tree-select/tree-select-search-release-driver';
import Fixture from './TreeSelectSearchReleaseFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(searchReleaseCases, profile) || !target) {
  throw new Error('Missing TreeSelect search release profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as SearchReleaseProfile } });
