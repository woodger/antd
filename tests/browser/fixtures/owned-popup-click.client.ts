// Mounts one click profile from the built public package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { ownedPopupClickProfiles } from '../popup/owned-popup-click-driver';
import Fixture from './OwnedPopupClickFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = ownedPopupClickProfiles.find(value => value === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing owned click profile or mount target');
}

mount(Fixture, { target, props: { profile } });
