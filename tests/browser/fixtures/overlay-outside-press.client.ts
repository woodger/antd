import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { outsidePressProfiles } from '../popup/overlay-outside-press-driver';
import OverlayOutsidePressFixture from './OverlayOutsidePressFixture.svelte';

const query = new URLSearchParams(location.search);
const profileId = query.get('profile');
const profile = outsidePressProfiles.find(entry => entry.id === profileId);
const target = document.getElementById('root');

if (!target || !profile) throw new Error('Missing overlay outside-press fixture');
mount(OverlayOutsidePressFixture, { target, props: { profile } });
