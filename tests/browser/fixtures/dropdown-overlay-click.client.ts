// Mounts the requested overlay click profile from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { overlayClickProfiles } from '../dropdown/dropdown-overlay-click-driver';
import Fixture from './DropdownOverlayClickFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = overlayClickProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing Dropdown click profile or mount target');
}

mount(Fixture, { target, props: { profile, outsideMount: params.has('outside-mount') } });
