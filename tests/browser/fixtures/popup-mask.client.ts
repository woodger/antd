// Runs one mask profile through the published package entry.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { popupMaskProfiles } from '../popup/popup-mask-driver';
import Fixture from './PopupMaskFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = popupMaskProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing popup mask profile or mount target');
}

mount(Fixture, { target, props: { profile } });
