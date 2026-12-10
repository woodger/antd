import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { overlayFocusDismissalProfiles } from '../popup/overlay-focus-dismissal-driver';
import Fixture from './OverlayFocusDismissalFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = overlayFocusDismissalProfiles.find(sample => sample.id === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the focus dismissal profile or mount target');
}

mount(Fixture, { target, props: { profile } });
