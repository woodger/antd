// Mounts the outside press fixture using the built Svelte package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { menuOutsideProfiles } from '../menu/menu-outside-press-driver';
import Fixture from './MenuOutsidePressFixture.svelte';

const id = new URLSearchParams(location.search).get('profile');
const profile = menuOutsideProfiles.find(entry => entry.id === id);
const target = document.getElementById('root');
if (!target || !profile) throw new Error('Missing Menu outside press fixture');

mount(Fixture, { target, props: { profile } });
