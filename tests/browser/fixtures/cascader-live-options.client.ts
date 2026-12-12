import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { cascaderLiveCases, type CascaderLiveProfile } from '../cascader/cascader-live-options-driver';
import Fixture from './CascaderLiveOptionsFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(cascaderLiveCases, profile) || !target) {
  throw new Error('Missing Cascader live options profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as CascaderLiveProfile } });
