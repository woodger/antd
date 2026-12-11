import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  searchReleaseProfiles, type SearchReleaseProfile
} from '../select/select-search-release-driver';
import Fixture from './SelectSearchReleaseFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(searchReleaseProfiles, profile) || !target) {
  throw new Error('Missing Select search release profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as SearchReleaseProfile } });
