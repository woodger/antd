import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import OverlayOpenReleaseFixture from './OverlayOpenReleaseFixture.svelte';
import { overlayReleaseOwners, overlayReleaseProfiles } from '../popup/overlay-open-release-driver';

const params = new URLSearchParams(location.search);
const owner = overlayReleaseOwners.find(value => value === params.get('owner'));
const profile = overlayReleaseProfiles.find(value => value === params.get('profile'));
const target = document.getElementById('root');
if (!owner || !profile || !target) {
  throw new Error('Missing the overlay release profile or mount target');
}

mount(OverlayOpenReleaseFixture, { target, props: { owner, profile } });
